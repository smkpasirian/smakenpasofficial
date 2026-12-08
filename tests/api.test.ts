import {afterAll, beforeAll, describe, expect, test} from "bun:test";
import {createHmac} from "node:crypto";
import {existsSync, rmSync} from "node:fs";
import {join} from "node:path";

const dbPath = join(import.meta.dir, "tmp-api-test.db");
process.env.DATABASE_URL = dbPath;
process.env.TOKEN_SECRET = "test-secret";
process.env.UPLOAD_DIR = join(import.meta.dir, "tmp-uploads");

if (existsSync(dbPath)) {
    rmSync(dbPath);
}
if (existsSync(process.env.UPLOAD_DIR)) {
    rmSync(process.env.UPLOAD_DIR, {recursive: true, force: true});
}

const {apiRoutes} = await import("../src/api");
const {seed} = await import("../src/db/seed");

const app = apiRoutes();
let adminCookie = "";
let createdMajorId = 0;
let createdGalleryId = 0;
let createdMessageId = 0;
let createdComplaintId = 0;
let createdTestimonialId = 0;
let createdUserId = 0;

function testToken(userId: number) {
    const payload = `${userId}.${Date.now()}`;
    const signature = createHmac("sha256", process.env.TOKEN_SECRET!).update(payload).digest("hex");
    return `${payload}.${signature}`;
}

async function json(res: Response) {
    return res.json() as Promise<any>;
}

async function request(path: string, init: RequestInit = {}) {
    return app.request(path, init);
}

async function adminRequest(path: string, init: RequestInit = {}) {
    return request(path, {
        ...init,
        headers: {
            Cookie: adminCookie,
            ...(init.headers || {})
        }
    });
}

function jsonInit(method: string, body: Record<string, unknown>): RequestInit {
    return {
        method,
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(body)
    };
}

beforeAll(async () => {
    await seed();
    adminCookie = `session=${testToken(1)}`;
    expect(adminCookie).toContain("session=");
});

afterAll(() => {
    if (existsSync(dbPath)) {
        rmSync(dbPath);
    }
    if (existsSync(process.env.UPLOAD_DIR!)) {
        rmSync(process.env.UPLOAD_DIR!, {recursive: true, force: true});
    }
});

describe("utility response endpoints", () => {
    test("health returns ok", async () => {
        const res = await request("/health");
        const body = await json(res);
        expect(res.status).toBe(200);
        expect(body.ok).toBe(true);
        expect(body.data.status).toBe("ok");
    });

    test("protected endpoint rejects unauthenticated requests", async () => {
        const res = await request("/auth/me");
        const body = await json(res);
        expect(res.status).toBe(401);
        expect(body.ok).toBe(false);
    });
});

describe("auth endpoints", () => {
    test("password login is disabled", async () => {
        const res = await request("/auth/login", jsonInit("POST", {username: "admin", password: "wrong"}));
        const body = await json(res);
        expect(res.status).toBe(410);
        expect(body.error.message).toContain("Google");
    });

    test("auth me returns current admin", async () => {
        const res = await adminRequest("/auth/me");
        const body = await json(res);
        expect(res.status).toBe(200);
        expect(body.data.username).toBe("admin");
        expect(body.data.role).toBe("admin");
    });

    test("google login reports missing oauth configuration", async () => {
        const res = await request("/auth/google");
        const body = await json(res);
        expect(res.status).toBe(400);
        expect(body.ok).toBe(false);
    });

    test("google callback rejects invalid state before token exchange", async () => {
        process.env.GOOGLE_CLIENT_ID = "client-test";
        process.env.GOOGLE_CLIENT_SECRET = "secret-test";
        const res = await request("/auth/google/callback?state=bad&code=code-test", {
            headers: {Cookie: "google_oauth_state=other"}
        });
        expect(res.status).toBe(302);
        expect(res.headers.get("location")).toContain("oauth=invalid_state");
        delete process.env.GOOGLE_CLIENT_ID;
        delete process.env.GOOGLE_CLIENT_SECRET;
    });

    test("logout clears session", async () => {
        const res = await adminRequest("/auth/logout", {method: "POST"});
        const body = await json(res);
        expect(res.status).toBe(200);
        expect(body.data.logout).toBe(true);
    });
});

describe("public endpoints", () => {
    test("home payload contains school data and testimonials", async () => {
        const res = await request("/public/home");
        const body = await json(res);
        expect(res.status).toBe(200);
        expect(body.data.settings.schoolName).toBeTruthy();
        expect(Array.isArray(body.data.testimonials)).toBe(true);
    });

    test("profile payload contains facilities", async () => {
        const res = await request("/public/profile");
        const body = await json(res);
        expect(res.status).toBe(200);
        expect(Array.isArray(body.data.facilities)).toBe(true);
    });

    test("lumajang region endpoints return districts and villages", async () => {
        const districts = await json(await request("/public/lumajang-districts"));
        expect(districts.data.some((item: any) => item.id === "3508030")).toBe(true);

        const villages = await json(await request("/public/lumajang-villages/3508030"));
        expect(villages.data.some((item: any) => item.name === "CANDIPURO")).toBe(true);
    });

    test("wordpress preview endpoint returns an array", async () => {
        const res = await request("/public/wordpress");
        const body = await json(res);
        expect(res.status).toBe(200);
        expect(Array.isArray(body.data)).toBe(true);
    });

    test("public student info only returns active admin-managed items", async () => {
        const active = await json(await adminRequest("/student-infos", jsonInit("POST", {
            title: "Info Siswa Aktif",
            category: "Akademik",
            content: "Konten khusus siswa.",
            status: "active"
        })));
        const draft = await json(await adminRequest("/student-infos", jsonInit("POST", {
            title: "Info Siswa Draft",
            category: "Draft",
            content: "Tidak tampil untuk publik.",
            status: "draft"
        })));

        const res = await request("/public/student-infos");
        const body = await json(res);
        expect(res.status).toBe(200);
        expect(body.data.some((item: any) => item.id === active.data.id)).toBe(true);
        expect(body.data.some((item: any) => item.id === draft.data.id)).toBe(false);

        await adminRequest(`/student-infos/${active.data.id}`, {method: "DELETE"});
        await adminRequest(`/student-infos/${draft.data.id}`, {method: "DELETE"});
    });

    test("public student services only returns active ordered admin-managed items", async () => {
        const first = await json(await adminRequest("/student-services", jsonInit("POST", {
            title: "Layanan Siswa Pertama",
            description: "Tampil pertama.",
            url: "/siswa",
            icon: "book",
            sortOrder: 10,
            isActive: true
        })));
        const second = await json(await adminRequest("/student-services", jsonInit("POST", {
            title: "Layanan Siswa Kedua",
            description: "Tampil kedua.",
            url: "/agenda",
            icon: "calendar",
            sortOrder: 11,
            isActive: true
        })));
        const inactive = await json(await adminRequest("/student-services", jsonInit("POST", {
            title: "Layanan Siswa Nonaktif",
            description: "Tidak tampil.",
            url: "/kontak",
            icon: "phone",
            sortOrder: 9,
            isActive: false
        })));

        const res = await request("/public/student-services");
        const body = await json(res);
        const ids = body.data.map((item: any) => item.id);
        expect(res.status).toBe(200);
        expect(ids.indexOf(first.data.id)).toBeLessThan(ids.indexOf(second.data.id));
        expect(ids.includes(inactive.data.id)).toBe(false);

        await adminRequest(`/student-services/${first.data.id}`, {method: "DELETE"});
        await adminRequest(`/student-services/${second.data.id}`, {method: "DELETE"});
        await adminRequest(`/student-services/${inactive.data.id}`, {method: "DELETE"});
    });

    test("public student announcements only returns active admin-managed items", async () => {
        const active = await json(await adminRequest("/student-announcements", jsonInit("POST", {
            title: "Pengumuman Siswa Aktif",
            content: "Tampil di halaman siswa.",
            status: "active"
        })));
        const draft = await json(await adminRequest("/student-announcements", jsonInit("POST", {
            title: "Pengumuman Siswa Draft",
            content: "Tidak tampil di halaman siswa.",
            status: "draft"
        })));

        const res = await request("/public/student-announcements");
        const body = await json(res);
        expect(res.status).toBe(200);
        expect(body.data.some((item: any) => item.id === active.data.id)).toBe(true);
        expect(body.data.some((item: any) => item.id === draft.data.id)).toBe(false);

        await adminRequest(`/student-announcements/${active.data.id}`, {method: "DELETE"});
        await adminRequest(`/student-announcements/${draft.data.id}`, {method: "DELETE"});
    });

    test("public student agendas only returns scheduled admin-managed items", async () => {
        const scheduled = await json(await adminRequest("/student-agendas", jsonInit("POST", {
            title: "Agenda Siswa Terjadwal",
            startDate: "2026-06-20",
            endDate: "2026-06-20",
            location: "Aula",
            description: "Tampil di agenda siswa.",
            status: "scheduled"
        })));
        const draft = await json(await adminRequest("/student-agendas", jsonInit("POST", {
            title: "Agenda Siswa Draft",
            startDate: "2026-06-21",
            location: "Ruang BK",
            description: "Tidak tampil di agenda siswa.",
            status: "draft"
        })));

        const res = await request("/public/student-agendas");
        const body = await json(res);
        expect(res.status).toBe(200);
        expect(body.data.some((item: any) => item.id === scheduled.data.id)).toBe(true);
        expect(body.data.some((item: any) => item.id === draft.data.id)).toBe(false);

        await adminRequest(`/student-agendas/${scheduled.data.id}`, {method: "DELETE"});
        await adminRequest(`/student-agendas/${draft.data.id}`, {method: "DELETE"});
    });

    test("public testimonial submission creates pending item", async () => {
        const form = new FormData();
        form.append("name", "Alumni Test");
        form.append("graduationYear", "2024");
        form.append("occupation", "QA");
        form.append("whatsapp", "081234567890");
        form.append("telegram", "alumni.test");
        form.append("instagram", "alumni.test");
        form.append("tiktok", "alumni.test");
        form.append("facebook", "alumni.test");
        form.append("youtube", "alumni.test");
        form.append("message", "Pengalaman sekolah sangat membantu.");
        form.append("photo", new File(["test-image"], "alumni.jpg", {type: "image/jpeg"}));
        const res = await request("/public/testimonials", {method: "POST", body: form});
        const body = await json(res);
        expect(res.status).toBe(201);
        expect(body.data.status).toBe("pending");
        expect(body.data.photoUrl).toStartWith("/uploads/");
        expect(body.data.whatsapp).toBe("https://wa.me/6281234567890");
        expect(body.data.telegram).toBe("https://t.me/alumni.test");
        expect(body.data.instagram).toBe("https://instagram.com/alumni.test");
        expect(body.data.tiktok).toBe("https://www.tiktok.com/@alumni.test");
        expect(body.data.facebook).toBe("https://facebook.com/alumni.test");
        expect(body.data.youtube).toBe("https://www.youtube.com/@alumni.test");
        createdTestimonialId = body.data.id;
    });

    test("public testimonial rejects non-image photo", async () => {
        const form = new FormData();
        form.append("name", "Alumni Invalid Photo");
        form.append("message", "Testimoni dengan lampiran tidak valid.");
        form.append("photo", new File(["not-an-image"], "document.txt", {type: "text/plain"}));
        const res = await request("/public/testimonials", {method: "POST", body: form});
        const body = await json(res);
        expect(res.status).toBe(400);
        expect(body.error.message).toContain("file gambar");
    });

    test("public testimonial validation requires name and message", async () => {
        const res = await request("/public/testimonials", jsonInit("POST", {name: ""}));
        expect(res.status).toBe(400);
    });

    test("public complaint submission creates new complaint", async () => {
        const form = new FormData();
        form.append("name", "Pelapor Test");
        form.append("reporterRole", "Siswa");
        form.append("classOrUnit", "XII RPL 1");
        form.append("phone", "08123");
        form.append("email", "pelapor@test.local");
        form.append("category", "Layanan Sekolah");
        form.append("title", "Keluhan layanan");
        form.append("complaint", "Ada kendala pada layanan sekolah.");
        form.append("expectation", "Mohon ditindaklanjuti.");
        form.append("attachment", new File(["bukti"], "bukti.txt", {type: "text/plain"}));
        const res = await request("/public/complaints", {method: "POST", body: form});
        const body = await json(res);
        expect(res.status).toBe(201);
        expect(body.data.status).toBe("new");
        expect(body.data.attachmentUrl).toContain("/uploads/");
        createdComplaintId = body.data.id;
    });
});

describe("settings and profile endpoints", () => {
    test("settings can be read and updated by admin", async () => {
        const before = await json(await request("/settings"));
        const res = await adminRequest("/settings", jsonInit("PUT", {
            ...before.data,
            tagline: "Tagline Test",
            quickLinks: [
                {label: "E-raport", url: "https://eraport.example.test", icon: "report", tone: "aqua"},
                {label: "BKK", url: "/bkk", icon: "briefcase", tone: "violet"}
            ]
        }));
        const body = await json(res);
        expect(res.status).toBe(200);
        expect(body.data.tagline).toBe("Tagline Test");
        expect(body.data.quickLinks.length).toBe(2);
        expect(body.data.quickLinks[0].url).toBe("https://eraport.example.test");
    });

    test("profile can be read and updated by admin", async () => {
        const before = await json(await request("/profile"));
        const formerPrincipals = [
            {name: "Drs. Ahmad", period: "2005 - 2010", photoUrl: "https://example.test/ahmad.jpg", order: 2},
            {name: "Dra. Siti", period: "2010 - 2015", photoUrl: "https://example.test/siti.jpg", order: 1}
        ];
        const res = await adminRequest("/profile", jsonInit("PUT", {
            ...before.data,
            location: "Lokasi Test",
            formerPrincipals,
            identity: {
                ...(before.data.identity || {}),
                principalIdentityName: "Dermawan Triwahyono,ST,MM",
                principalIdentityBirth: "Lumajang,03 Maret 1976",
                principalIdentityAddress: "Dsn. Krajan RT.18/ RW.05\nDesa Yosowilangun Lor\nKec. Yosowilangun, Kab. Lumajang",
                principalIdentityPhone: "085236083132",
                principalIdentityDecreeNumber: "800/9767/204/2025",
                principalIdentityDecreeDate: "09 Mei 2025",
                principalIdentityAppointingOfficial: "Dra. Hj. Khofifah Indar Parawansa, M.Si\nGubernur Jawa Timur",
                committeeMembers: "5 orang",
                committeeChair: "Sugeng Ngabekti",
                committeeDecreeNumber: "421.5/001/101.6.5.17/2023",
                committeeDecreeDate: "3 Agustus 2023"
            },
            mission: "1. Poin satu<br>2. Poin dua\n3) Poin tiga\n- Poin empat\n• Poin lima",
            management: {
                ...(before.data.management || {}),
                kurikulum: {
                    lead: "Kurikulum Test",
                    points: ["Poin A", "Poin B"],
                    resources: [
                        {label: "Panduan Kurikulum", type: "file", url: "https://example.test/panduan-kurikulum.pdf"},
                        {label: "Portal Kurikulum", type: "link", url: "https://example.test/kurikulum"}
                    ]
                }
            }
        }));
        const body = await json(res);
        expect(res.status).toBe(200);
        expect(body.data.location).toBe("Lokasi Test");
        expect(body.data.formerPrincipals).toEqual([
            formerPrincipals[1],
            formerPrincipals[0]
        ]);
        expect(body.data.identity.principalIdentityName).toBe("Dermawan Triwahyono,ST,MM");
        expect(body.data.identity.committeeChair).toBe("Sugeng Ngabekti");
        expect(body.data.mission).toBe("Poin satu\nPoin dua\nPoin tiga\nPoin empat\nPoin lima");
        expect(body.data.management.kurikulum.lead).toBe("Kurikulum Test");
        expect(body.data.management.kurikulum.resources.length).toBe(2);
    });
});

describe("admin CRUD endpoints", () => {
    test("majors supports create, read, update, and delete", async () => {
        const create = await adminRequest("/majors", jsonInit("POST", {
            name: "Jurusan Test",
            description: "Desc",
            instagram: "jurusan.test",
            tiktok: "@jurusan.test",
            facebook: "jurusan.test",
            youtube: "@jurusan.test",
            isFeatured: true
        }));
        const created = await json(create);
        createdMajorId = created.data.id;
        expect(create.status).toBe(201);
        expect(created.data.slug).toBe("jurusan-test");
        expect(created.data.instagram).toBe("https://instagram.com/jurusan.test");
        expect(created.data.tiktok).toBe("https://www.tiktok.com/@jurusan.test");
        expect(created.data.facebook).toBe("https://facebook.com/jurusan.test");
        expect(created.data.youtube).toBe("https://www.youtube.com/@jurusan.test");

        const one = await json(await request(`/majors/${createdMajorId}`));
        expect(one.data.name).toBe("Jurusan Test");

        const update = await json(await adminRequest(`/majors/${createdMajorId}`, jsonInit("PUT", {
            name: "Jurusan Test Update",
            slug: "jurusan-test-update"
        })));
        expect(update.data.name).toBe("Jurusan Test Update");

        const remove = await adminRequest(`/majors/${createdMajorId}`, {method: "DELETE"});
        expect(remove.status).toBe(200);
        createdMajorId = 0;
    });

    test("teachers list endpoint returns array", async () => {
        const body = await json(await request("/teachers"));
        expect(Array.isArray(body.data)).toBe(true);
    });

    test("teachers can be deleted and missing IDs return 404", async () => {
        const create = await adminRequest("/teachers", jsonInit("POST", {
            name: "Guru Hapus Test",
            position: "Guru",
            subject: "Pengujian",
            expertise: "Quality Assurance",
            status: "active"
        }));
        const created = await json(create);
        expect(create.status).toBe(201);

        const remove = await adminRequest(`/teachers/${created.data.id}`, {method: "DELETE"});
        const removed = await json(remove);
        expect(remove.status).toBe(200);
        expect(removed.data.deleted).toBe(true);
        expect(removed.data.id).toBe(created.data.id);

        const missing = await adminRequest(`/teachers/${created.data.id}`, {method: "DELETE"});
        const missingBody = await json(missing);
        expect(missing.status).toBe(404);
        expect(missingBody.ok).toBe(false);
        expect(missingBody.error.message).toBe("Data tidak ditemukan.");
    }, {timeout: 10000});

    test("teachers import template can be downloaded by admin", async () => {
        const res = await adminRequest("/teachers/import/template.csv");
        const body = await res.text();
        expect(res.status).toBe(200);
        expect(res.headers.get("content-type")).toContain("text/csv");
        expect(body).toContain("Nama");
        expect(body).toContain("Jabatan");
        expect(body).toContain("Photo URL");
    });

    test("teachers can be imported from google sheets", async () => {
        const originalFetch = globalThis.fetch;
        (globalThis as any).fetch = async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes("docs.google.com/spreadsheets")) {
                return new Response(
                    [
                        "Nama,Jabatan,Mapel,Bidang Keahlian,Status",
                        "Guru Import 1,Guru,Matematika,Matematika,active",
                        "Guru Import 2,Wakil Kepala Sekolah,BK,Manajemen Kesiswaan,nonaktif"
                    ].join("\n"),
                    {status: 200, headers: {"Content-Type": "text/csv"}}
                );
            }
            return originalFetch(input);
        };

        try {
            const res = await adminRequest("/teachers/import/google-sheets", jsonInit("POST", {
                url: "https://docs.google.com/spreadsheets/d/mock-sheet/edit#gid=0",
                mode: "upsert"
            }));
            const body = await json(res);
            expect(res.status).toBe(200);
            expect(body.data.imported).toBe(2);
            expect(body.data.inserted + body.data.updated).toBe(2);

            const teachersBody = await json(await request("/teachers"));
            const importedOne = teachersBody.data.find((teacher: any) => teacher.name === "Guru Import 1");
            const importedTwo = teachersBody.data.find((teacher: any) => teacher.name === "Guru Import 2");
            expect(importedOne.subject).toBe("Matematika");
            expect(importedTwo.status).toBe("inactive");
        } finally {
            globalThis.fetch = originalFetch;
        }
    });

    test("teachers import returns json error for invalid sheet url", async () => {
        const originalFetch = globalThis.fetch;
        (globalThis as any).fetch = async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes("docs.google.com/spreadsheets")) {
                return new Response("not found", {status: 404, headers: {"Content-Type": "text/plain"}});
            }
            return originalFetch(input);
        };

        try {
            const res = await adminRequest("/teachers/import/google-sheets", jsonInit("POST", {
                url: "16RiJE6X-KpSZYGUBnRcS9L_y_wTXijnkAp_nwQK7EE",
                mode: "upsert"
            }));
            const body = await json(res);
            expect(res.status).toBe(400);
            expect(body.ok).toBe(false);
            expect(body.error.message).toContain("tidak ditemukan");
        } finally {
            globalThis.fetch = originalFetch;
        }
    });

    test("facilities list endpoint returns array", async () => {
        const body = await json(await request("/facilities"));
        expect(Array.isArray(body.data)).toBe(true);
    });

    test("galleries and gallery items can be managed", async () => {
        const gallery = await json(await adminRequest("/galleries", jsonInit("POST", {
            title: "Galeri Test",
            slug: "galeri-test",
            category: "Test",
            albumUrl: "https://photos.app.goo.gl/example"
        })));
        createdGalleryId = gallery.data.id;
        expect(gallery.data.slug).toBe("galeri-test");
        expect(gallery.data.albumUrl).toBe("https://photos.app.goo.gl/example");

        const item = await json(await adminRequest("/gallery-items", jsonInit("POST", {
            galleryId: createdGalleryId,
            title: "Item Test",
            type: "image"
        })));
        expect(item.data.galleryId).toBe(createdGalleryId);

        const removeItem = await adminRequest(`/gallery-items/${item.data.id}`, {method: "DELETE"});
        expect(removeItem.status).toBe(200);
        const removeGallery = await adminRequest(`/galleries/${createdGalleryId}`, {method: "DELETE"});
        expect(removeGallery.status).toBe(200);
        createdGalleryId = 0;
    });

    test("agendas list endpoint returns array", async () => {
        const body = await json(await request("/agendas"));
        expect(Array.isArray(body.data)).toBe(true);
    });

    test("public agenda calendar only returns scheduled admin agendas", async () => {
        const scheduled = await json(await adminRequest("/agendas", jsonInit("POST", {
            title: "Agenda Kalender Publik",
            startDate: "2026-06-15",
            endDate: "2026-06-16",
            location: "Aula Sekolah",
            description: "Agenda yang tampil pada kalender publik.",
            status: "scheduled"
        })));
        const draft = await json(await adminRequest("/agendas", jsonInit("POST", {
            title: "Agenda Kalender Draft",
            startDate: "2026-06-17",
            location: "Ruang Rapat",
            description: "Agenda yang belum dipublikasikan.",
            status: "draft"
        })));

        const publicResponse = await request("/public/agendas");
        const publicBody = await json(publicResponse);
        expect(publicResponse.status).toBe(200);
        expect(publicBody.data.some((item: any) => item.id === scheduled.data.id)).toBe(true);
        expect(publicBody.data.some((item: any) => item.id === draft.data.id)).toBe(false);

        const homeBody = await json(await request("/public/home"));
        expect(homeBody.data.agendas.some((item: any) => item.id === scheduled.data.id)).toBe(true);
        expect(homeBody.data.agendas.some((item: any) => item.id === draft.data.id)).toBe(false);

        await adminRequest(`/agendas/${scheduled.data.id}`, {method: "DELETE"});
        await adminRequest(`/agendas/${draft.data.id}`, {method: "DELETE"});
    });

    test("public agenda accepts legacy mixed-case scheduled status", async () => {
        const legacy = await json(await adminRequest("/agendas", jsonInit("POST", {
            title: "Agenda Legacy",
            startDate: "2026-06-22",
            endDate: "2026-06-22",
            location: "Aula",
            description: "Masih harus tampil di publik.",
            status: "Scheduled"
        })));

        const publicResponse = await json(await request("/public/agendas"));
        expect(publicResponse.data.some((item: any) => item.id === legacy.data.id)).toBe(true);

        await adminRequest(`/agendas/${legacy.data.id}`, {method: "DELETE"});
    });

    test("public agenda treats empty status as scheduled for legacy rows", async () => {
        const legacy = await json(await adminRequest("/agendas", jsonInit("POST", {
            title: "Agenda Status Kosong",
            startDate: "2026-06-24",
            endDate: "2026-06-24",
            location: "Lab",
            description: "Harus tetap muncul di publik.",
            status: ""
        })));

        const publicResponse = await json(await request("/public/agendas"));
        expect(publicResponse.data.some((item: any) => item.id === legacy.data.id)).toBe(true);

        await adminRequest(`/agendas/${legacy.data.id}`, {method: "DELETE"});
    });

    test("announcements list endpoint returns array", async () => {
        const body = await json(await request("/announcements"));
        expect(Array.isArray(body.data)).toBe(true);
    });

    test("downloads list endpoint returns array", async () => {
        const body = await json(await request("/downloads"));
        expect(Array.isArray(body.data)).toBe(true);
    });

    test("banners list endpoint returns array", async () => {
        const body = await json(await request("/banners"));
        expect(Array.isArray(body.data)).toBe(true);
    });

    test("complaints can be listed and updated by admin", async () => {
        const list = await json(await adminRequest("/complaints"));
        expect(Array.isArray(list.data)).toBe(true);
        expect(list.data.some((item: any) => item.id === createdComplaintId)).toBe(true);

        const res = await adminRequest(`/complaints/${createdComplaintId}`, jsonInit("PUT", {
            status: "reviewed",
            category: "Layanan Sekolah",
            title: "Keluhan layanan",
            complaint: "Ada kendala pada layanan sekolah."
        }));
        const body = await json(res);
        expect(res.status).toBe(200);
        expect(body.data.status).toBe("reviewed");
    });

    test("testimonials can be approved by admin", async () => {
        const res = await adminRequest(`/testimonials/${createdTestimonialId}`, jsonInit("PUT", {
            name: "Alumni Test",
            graduationYear: "2024",
            occupation: "QA",
            whatsapp: "081234567890",
            telegram: "alumni.test",
            instagram: "alumni.test",
            tiktok: "alumni.test",
            facebook: "alumni.test",
            youtube: "alumni.test",
            message: "Pengalaman sekolah sangat membantu.",
            status: "approved"
        }));
        const body = await json(res);
        expect(res.status).toBe(200);
        expect(body.data.status).toBe("approved");
        expect(body.data.whatsapp).toBe("https://wa.me/6281234567890");
        expect(body.data.telegram).toBe("https://t.me/alumni.test");
        expect(body.data.instagram).toBe("https://instagram.com/alumni.test");
        expect(body.data.youtube).toBe("https://www.youtube.com/@alumni.test");
    });
});

describe("messages, users, upload, and stats endpoints", () => {
    test("public message submission and admin update works", async () => {
        const create = await request("/messages", jsonInit("POST", {
            name: "Pengirim",
            email: "sender@example.test",
            phone: "0800",
            subject: "Halo",
            message: "Pesan test"
        }));
        const created = await json(create);
        createdMessageId = created.data.id;
        expect(create.status).toBe(201);

        const update = await json(await adminRequest(`/messages/${createdMessageId}`, jsonInit("PUT", {
            ...created.data,
            status: "read"
        })));
        expect(update.data.status).toBe("read");
    });

    test("users can be created, updated, listed, and deleted", async () => {
        const create = await adminRequest("/users", jsonInit("POST", {
            name: "User Test",
            username: "usertest",
            email: "user@test.local",
            password: "secret123",
            role: "admin"
        }));
        const created = await json(create);
        createdUserId = created.data.id;
        expect(create.status).toBe(201);
        expect(created.data.password).toBeUndefined();

        const list = await json(await adminRequest("/users"));
        expect(list.data.some((user: any) => user.username === "usertest")).toBe(true);

        const update = await json(await adminRequest(`/users/${createdUserId}`, jsonInit("PUT", {
            name: "User Test Update",
            username: "usertest",
            email: "user@test.local",
            role: "admin"
        })));
        expect(update.data.name).toBe("User Test Update");

        const remove = await adminRequest(`/users/${createdUserId}`, {method: "DELETE"});
        expect(remove.status).toBe(200);
        createdUserId = 0;
    });

    test("admin can see completed public user profile data", async () => {
        const create = await json(await adminRequest("/users", jsonInit("POST", {
            name: "Public User",
            username: "publicuser",
            email: "public@test.local",
            password: "secret123",
            role: "user"
        })));
        const userId = create.data.id;
        const userCookie = `session=${testToken(userId)}`;

        const saveProfile = await request("/auth/profile", {
            ...jsonInit("PUT", {
                name: "Public User",
                districtId: "3508040",
                districtName: "PASIRIAN",
                villageId: "3508040001",
                villageName: "CONDRO",
                address: "Jl. Sekolah No. 1",
                whatsapp: "081234567890"
            }),
            headers: {Cookie: userCookie, "Content-Type": "application/json"}
        });
        expect(saveProfile.status).toBe(200);

        const list = await json(await adminRequest("/users"));
        const row = list.data.find((item: any) => item.id === userId);
        expect(row.role).toBe("user");
        expect(row.profileCompleted).toBe(true);
        expect(row.districtName).toBe("PASIRIAN");
        expect(row.villageName).toBe("CONDRO");
        expect(row.address).toBe("Jl. Sekolah No. 1");
        expect(row.whatsapp).toBe("6281234567890");

        await adminRequest(`/users/${userId}`, {method: "DELETE"});
    });

    test("editor role only accesses admin features allowed by admin", async () => {
        const access = await json(await adminRequest("/editor-permissions", jsonInit("PUT", {
            permissions: ["studentInfos"]
        })));
        expect(access.data.permissions).toContain("studentInfos");

        const create = await json(await adminRequest("/users", jsonInit("POST", {
            name: "Editor Test",
            username: "editortest",
            email: "editor@test.local",
            password: "secret123",
            role: "editor"
        })));
        const editorId = create.data.id;
        const editorCookie = `session=${testToken(editorId)}`;

        const me = await json(await request("/auth/me", {headers: {Cookie: editorCookie}}));
        expect(me.data.role).toBe("editor");
        expect(me.data.permissions).toContain("studentInfos");

        const allowed = await request("/student-infos", {
            ...jsonInit("POST", {
                title: "Info Editor",
                category: "Editor",
                content: "Dibuat editor.",
                status: "active"
            }),
            headers: {Cookie: editorCookie, "Content-Type": "application/json"}
        });
        const allowedBody = await json(allowed);
        expect(allowed.status).toBe(201);

        const denied = await request("/banners", {
            ...jsonInit("POST", {title: "Banner Editor", subtitle: "Tidak boleh"}),
            headers: {Cookie: editorCookie, "Content-Type": "application/json"}
        });
        expect(denied.status).toBe(403);

        const userList = await request("/users", {headers: {Cookie: editorCookie}});
        expect(userList.status).toBe(403);

        await adminRequest(`/student-infos/${allowedBody.data.id}`, {method: "DELETE"});
        await adminRequest(`/users/${editorId}`, {method: "DELETE"});
        await adminRequest("/editor-permissions", jsonInit("PUT", {permissions: []}));
    });

    test("current admin cannot delete self", async () => {
        const me = await json(await adminRequest("/auth/me"));
        const res = await adminRequest(`/users/${me.data.id}`, {method: "DELETE"});
        expect(res.status).toBe(400);
    });

    test("upload stores a file", async () => {
        const form = new FormData();
        form.append("file", new File(["hello"], "hello.txt", {type: "text/plain"}));
        const res = await adminRequest("/upload", {method: "POST", body: form});
        const body = await json(res);
        expect(res.status).toBe(201);
        expect(body.data.url).toContain("/uploads/");
    });

    test("stats returns aggregate counts and notification counts", async () => {
        const res = await adminRequest("/stats");
        const body = await json(res);
        expect(res.status).toBe(200);
        expect(body.data).toHaveProperty("messages");
        expect(body.data).toHaveProperty("newMessages");
        expect(body.data).toHaveProperty("pendingTestimonials");
    });

    test("stats counts drafts per status resource and increments with new drafts", async () => {
        const before = await json(await adminRequest("/stats"));
        for (const key of ["draftArticles", "draftAnnouncements", "draftAgendas", "draftStudentInfos", "draftStudentAnnouncements", "draftStudentAgendas"]) {
            expect(typeof before.data[key]).toBe("number");
        }
        const created = await json(await adminRequest("/articles", jsonInit("POST", {
            title: "Berita Draf Untuk Statistik",
            content: "Menghitung draf.",
            status: "draft",
            category: "Prestasi"
        })));
        expect(created.data.status).toBe("draft");
        expect(created.data.category).toBe("Prestasi");
        const after = await json(await adminRequest("/stats"));
        expect(after.data.draftArticles).toBe(before.data.draftArticles + 1);
        await adminRequest(`/articles/${created.data.id}`, {method: "DELETE"});
    });
});

describe("editor groups, draft-only writes, and major scoping", () => {
    const createdUserIds: number[] = [];
    const createdArticleIds: number[] = [];
    let majorAId = 0;
    let majorBId = 0;

    async function createEditor(username: string, editorGroup: string, majorId = 0) {
        const created = await json(await adminRequest("/users", jsonInit("POST", {
            name: `Editor ${username}`,
            username,
            email: `${username}@test.local`,
            password: "secret123",
            role: "editor",
            editorGroup,
            majorId
        })));
        createdUserIds.push(created.data.id);
        return {id: created.data.id, cookie: `session=${testToken(created.data.id)}`};
    }

    function asUser(cookie: string, path: string, init: RequestInit = {}) {
        return request(path, {
            ...init,
            headers: {Cookie: cookie, ...(init.headers || {})}
        });
    }

    function asUserJson(cookie: string, path: string, method: string, body: Record<string, unknown>) {
        return asUser(cookie, path, {
            ...jsonInit(method, body),
            headers: {Cookie: cookie, "Content-Type": "application/json"}
        });
    }

    beforeAll(async () => {
        const access = await json(await adminRequest("/editor-permissions", jsonInit("PUT", {
            permissions: ["articles"],
            groupPermissions: {
                humas: ["articles"],
                konsentrasi: ["majors"]
            }
        })));
        expect(access.data.permissions).toEqual(["articles"]);
        expect(access.data.groupPermissions.humas).toEqual(["articles"]);
        expect(access.data.groupPermissions.konsentrasi).toEqual(["majors"]);
        expect(access.data.groups.some((group: any) => group.key === "humas" && group.label === "Waka Humas")).toBe(true);
        expect(access.data.groups.some((group: any) => group.key === "tu" && group.label === "Tata Usaha")).toBe(true);

        const majorA = await json(await adminRequest("/majors", jsonInit("POST", {name: "Jurusan Konsentrasi A"})));
        const majorB = await json(await adminRequest("/majors", jsonInit("POST", {name: "Jurusan Konsentrasi B"})));
        majorAId = majorA.data.id;
        majorBId = majorB.data.id;
    });

    afterAll(async () => {
        for (const id of createdArticleIds) await adminRequest(`/articles/${id}`, {method: "DELETE"});
        for (const id of createdUserIds) await adminRequest(`/users/${id}`, {method: "DELETE"});
        if (majorAId) {
            await adminRequest(`/majors/${majorAId}`, {method: "DELETE"});
        }
        if (majorBId) {
            await adminRequest(`/majors/${majorBId}`, {method: "DELETE"});
        }
        await adminRequest("/editor-permissions", jsonInit("PUT", {permissions: [], groupPermissions: {}}));
    });

    test("editor writes are forced to draft and record the author", async () => {
        const editor = await createEditor("editorhumas", "humas");

        const me = await json(await asUser(editor.cookie, "/auth/me"));
        expect(me.data.role).toBe("editor");
        expect(me.data.editorGroup).toBe("humas");
        expect(me.data.permissions).toEqual(["articles"]);

        const res = await asUserJson(editor.cookie, "/articles", "POST", {
            title: "Berita Editor Humas",
            content: "Ditulis oleh editor humas.",
            status: "published"
        });
        const created = await json(res);
        expect(res.status).toBe(201);
        expect(created.data.status).toBe("draft");
        expect(created.data.authorName).toBe("Editor editorhumas");
        expect(created.data.updatedBy).toBe("Editor editorhumas");
        createdArticleIds.push(created.data.id);

        // Artikel terbit yang disunting editor kembali menjadi draft.
        const published = await json(await adminRequest("/articles", jsonInit("POST", {
            title: "Berita Terbit Admin",
            content: "Sudah terbit.",
            status: "published"
        })));
        createdArticleIds.push(published.data.id);
        expect(published.data.status).toBe("published");
        expect(published.data.authorName).toBeTruthy();

        const edited = await json(await asUserJson(editor.cookie, `/articles/${published.data.id}`, "PUT", {
            title: "Berita Terbit Admin",
            content: "Diubah oleh editor.",
            status: "published"
        }));
        expect(edited.data.status).toBe("draft");
        expect(edited.data.updatedBy).toBe("Editor editorhumas");
    });

    test("stats draft counts follow editor permissions and editor directory stays minimal", async () => {
        const humas = await createEditor("editorhumas3", "humas");
        const humasStats = await json(await asUser(humas.cookie, "/stats"));
        expect(humasStats.data).toHaveProperty("draftArticles");
        expect(typeof humasStats.data.draftArticles).toBe("number");
        expect(humasStats.data).not.toHaveProperty("draftAgendas");

        const konsentrasi = await createEditor("editorkonsentrasi2", "konsentrasi", majorAId);
        const konsStats = await json(await asUser(konsentrasi.cookie, "/stats"));
        expect(konsStats.data).not.toHaveProperty("draftArticles");
        expect(konsStats.data).toHaveProperty("majors");

        const directory = await json(await asUser(humas.cookie, "/editor-directory"));
        expect(Array.isArray(directory.data)).toBe(true);
        const mine = directory.data.find((entry: any) => entry.name === "Editor editorhumas3");
        expect(mine?.editorGroup).toBe("humas");
        for (const entry of directory.data) {
            expect(entry).toHaveProperty("name");
            expect(entry).toHaveProperty("editorGroup");
            expect(entry).not.toHaveProperty("email");
            expect(entry).not.toHaveProperty("username");
        }

        const anon = await request("/editor-directory");
        expect(anon.status).toBe(401);
    });

    test("group permissions gate features and missing groups fall back to global", async () => {
        const humas = await createEditor("editorhumas2", "humas");

        const allowed = await asUserJson(humas.cookie, "/articles", "POST", {
            title: "Berita Humas Kedua",
            content: "Boleh membuat berita.",
            status: "draft"
        });
        const allowedBody = await json(allowed);
        expect(allowed.status).toBe(201);
        createdArticleIds.push(allowedBody.data.id);

        const denied = await asUserJson(humas.cookie, "/banners", "POST", {title: "Banner Humas"});
        expect(denied.status).toBe(403);

        // Kelompok "tu" tidak punya entri di peta kelompok: memakai izin global.
        const tu = await createEditor("editortu", "tu");
        const tuMe = await json(await asUser(tu.cookie, "/auth/me"));
        expect(tuMe.data.editorGroup).toBe("tu");
        expect(tuMe.data.permissions).toEqual(["articles"]);

        const fallbackAllowed = await asUserJson(tu.cookie, "/articles", "POST", {
            title: "Berita Editor TU",
            content: "Memakai izin global.",
            status: "draft"
        });
        const fallbackBody = await json(fallbackAllowed);
        expect(fallbackAllowed.status).toBe(201);
        createdArticleIds.push(fallbackBody.data.id);

        const fallbackDenied = await asUserJson(tu.cookie, "/banners", "POST", {title: "Banner TU"});
        expect(fallbackDenied.status).toBe(403);
    });

    test("konsentrasi editor is scoped to the assigned major", async () => {
        const editor = await createEditor("editorkonsentrasi", "konsentrasi", majorAId);

        const me = await json(await asUser(editor.cookie, "/auth/me"));
        expect(me.data.editorGroup).toBe("konsentrasi");
        expect(me.data.majorId).toBe(majorAId);
        expect(me.data.permissions).toEqual(["majors"]);

        const list = await json(await asUser(editor.cookie, "/majors"));
        expect(Array.isArray(list.data)).toBe(true);
        expect(list.data.some((major: any) => major.id === majorAId)).toBe(true);
        expect(list.data.some((major: any) => major.id === majorBId)).toBe(false);

        const ownDetail = await asUser(editor.cookie, `/majors/${majorAId}`);
        expect(ownDetail.status).toBe(200);

        const otherDetail = await asUser(editor.cookie, `/majors/${majorBId}`);
        expect(otherDetail.status).toBe(403);

        const updateOwnRes = await asUserJson(editor.cookie, `/majors/${majorAId}`, "PUT", {
            name: "Jurusan Konsentrasi A",
            description: "Diperbarui ketua konsentrasi."
        });
        const updateOwn = await json(updateOwnRes);
        expect(updateOwnRes.status).toBe(200);
        expect(updateOwn.data.description).toBe("Diperbarui ketua konsentrasi.");

        const updateOther = await asUserJson(editor.cookie, `/majors/${majorBId}`, "PUT", {
            name: "Jurusan Konsentrasi B",
            description: "Tidak boleh diubah."
        });
        expect(updateOther.status).toBe(403);

        const create = await asUserJson(editor.cookie, "/majors", "POST", {name: "Jurusan Baru Editor"});
        expect(create.status).toBe(403);

        const remove = await asUser(editor.cookie, `/majors/${majorAId}`, {method: "DELETE"});
        expect(remove.status).toBe(403);
    });
});

describe("ruang workshop", () => {
    let workshopAgendaId = 0;
    let plainAgendaId = 0;
    let materialFileId = 0;
    let materialLinkId = 0;
    let submissionLinkId = 0;
    let submissionFileId = 0;
    let participantOneId = 0;
    let participantTwoId = 0;
    let editorPlainId = 0;
    let editorAgendaId = 0;
    let participantOneCookie = "";
    let participantTwoCookie = "";
    let editorPlainCookie = "";
    let editorAgendaCookie = "";

    async function createUser(name: string, username: string, email: string, role: string) {
        const created = await json(await adminRequest("/users", jsonInit("POST", {
            name, username, email, password: "secret123", role
        })));
        return {id: created.data.id as number, cookie: `session=${testToken(created.data.id)}`};
    }

    beforeAll(async () => {
        const workshopAgenda = await json(await adminRequest("/agendas", jsonInit("POST", {
            title: "Workshop Uji Ruang",
            startDate: "2026-12-05",
            endDate: "2026-12-05",
            location: "Aula Sekolah",
            description: "Agenda workshop untuk pengujian.",
            status: "scheduled",
            registrationEnabled: true,
            registrationSchools: "SMA NEGERI 1 LUMAJANG\nSMK NEGERI PASIRIAN",
            workshopEnabled: true
        })));
        expect(workshopAgenda.data.workshopEnabled).toBe(true);
        workshopAgendaId = workshopAgenda.data.id;

        const plainAgenda = await json(await adminRequest("/agendas", jsonInit("POST", {
            title: "Agenda Tanpa Workshop",
            startDate: "2026-12-06",
            location: "Ruang Rapat",
            description: "Agenda biasa tanpa ruang workshop.",
            status: "scheduled"
        })));
        plainAgendaId = plainAgenda.data.id;

        const one = await createUser("Peserta Satu", "pesertasatu", "peserta1@test.local", "user");
        participantOneId = one.id;
        participantOneCookie = one.cookie;
        const two = await createUser("Peserta Dua", "pesertadua", "peserta2@test.local", "user");
        participantTwoId = two.id;
        participantTwoCookie = two.cookie;
        const editorPlain = await createUser("Editor Tanpa Agenda", "editortanpaagenda", "editortanpaagenda@test.local", "editor");
        editorPlainId = editorPlain.id;
        editorPlainCookie = editorPlain.cookie;
        const editorAgenda = await createUser("Editor Agenda", "editoragenda", "editoragenda@test.local", "editor");
        editorAgendaId = editorAgenda.id;
        editorAgendaCookie = editorAgenda.cookie;
    });

    afterAll(async () => {
        await adminRequest("/editor-permissions", jsonInit("PUT", {permissions: []}));
        await adminRequest(`/agendas/${workshopAgendaId}`, {method: "DELETE"});
        await adminRequest(`/agendas/${plainAgendaId}`, {method: "DELETE"});
        for (const id of [participantOneId, participantTwoId, editorPlainId, editorAgendaId]) {
            if (id) {
                await adminRequest(`/users/${id}`, {method: "DELETE"});
            }
        }
    });

    test("migration creates workshop tables and column idempotently", async () => {
        const {sqlite} = await import("../src/db/client");
        const {migrate} = await import("../src/db/migrate");
        expect(() => {
            migrate();
            migrate();
        }).not.toThrow();
        const materialColumns = (sqlite.prepare("PRAGMA table_info(workshop_materials)").all() as {
            name: string
        }[]).map((column) => column.name);
        expect(materialColumns).toContain("agenda_id");
        expect(materialColumns).toContain("kind");
        expect(materialColumns).toContain("sort_order");
        const submissionColumns = (sqlite.prepare("PRAGMA table_info(workshop_submissions)").all() as {
            name: string
        }[]).map((column) => column.name);
        expect(submissionColumns).toContain("user_id");
        expect(submissionColumns).toContain("school_name");
        expect(submissionColumns).toContain("status");
        const agendaColumns = (sqlite.prepare("PRAGMA table_info(agendas)").all() as {
            name: string
        }[]).map((column) => column.name);
        expect(agendaColumns).toContain("workshop_enabled");
    });

    test("public workshop endpoint returns 404 when workshop is disabled", async () => {
        const disabled = await request(`/public/agendas/${plainAgendaId}/workshop`);
        expect(disabled.status).toBe(404);
        const missing = await request("/public/agendas/999999/workshop");
        expect(missing.status).toBe(404);
    });

    test("admin manages materials and material URLs stay hidden from anonymous visitors", async () => {
        const fileMaterial = await json(await adminRequest(`/agendas/${workshopAgendaId}/workshop-materials`, jsonInit("POST", {
            title: "Slide Sesi 1",
            kind: "file",
            url: "https://contoh.sch.id/slide-sesi-1.pdf",
            description: "Slide pembuka workshop.",
            sortOrder: 1
        })));
        expect(fileMaterial.data.title).toBe("Slide Sesi 1");
        materialFileId = fileMaterial.data.id;

        const linkMaterialRes = await adminRequest(`/agendas/${workshopAgendaId}/workshop-materials`, jsonInit("POST", {
            title: "Rekaman Sesi",
            kind: "link",
            url: "https://youtube.com/watch?v=uji",
            sortOrder: 2
        }));
        expect(linkMaterialRes.status).toBe(201);
        const linkMaterial = await json(linkMaterialRes);
        materialLinkId = linkMaterial.data.id;

        const invalid = await adminRequest(`/agendas/${workshopAgendaId}/workshop-materials`, jsonInit("POST", {
            title: "Materi Tanpa URL",
            kind: "file",
            url: ""
        }));
        expect(invalid.status).toBe(400);

        const denied = await request(`/agendas/${workshopAgendaId}/workshop-materials`, {
            ...jsonInit("POST", {title: "Materi Editor", kind: "link", url: "https://contoh.sch.id"}),
            headers: {Cookie: editorPlainCookie, "Content-Type": "application/json"}
        });
        expect(denied.status).toBe(403);

        const list = await json(await adminRequest(`/agendas/${workshopAgendaId}/workshop-materials`));
        expect(list.data.map((item: any) => item.id)).toEqual([materialFileId, materialLinkId]);

        const anonymous = await json(await request(`/public/agendas/${workshopAgendaId}/workshop`));
        expect(anonymous.data.authenticated).toBe(false);
        expect(anonymous.data.materials).toHaveLength(2);
        expect(anonymous.data.materials[0].title).toBe("Slide Sesi 1");
        expect("url" in anonymous.data.materials[0]).toBe(false);
        expect(anonymous.data.gallery).toEqual([]);
        expect(anonymous.data.schools).toEqual(["SMA NEGERI 1 LUMAJANG", "SMK NEGERI PASIRIAN"]);

        const loggedIn = await json(await request(`/public/agendas/${workshopAgendaId}/workshop`, {
            headers: {Cookie: participantOneCookie}
        }));
        expect(loggedIn.data.authenticated).toBe(true);
        expect(loggedIn.data.materials[0].url).toBe("https://contoh.sch.id/slide-sesi-1.pdf");

        const updated = await json(await adminRequest(`/workshop-materials/${materialLinkId}`, jsonInit("PUT", {sortOrder: 0})));
        expect(updated.data.sortOrder).toBe(0);
        const reordered = await json(await adminRequest(`/agendas/${workshopAgendaId}/workshop-materials`));
        expect(reordered.data[0].id).toBe(materialLinkId);

        const removed = await adminRequest(`/workshop-materials/${materialLinkId}`, {method: "DELETE"});
        expect(removed.status).toBe(200);
        const afterDelete = await json(await adminRequest(`/agendas/${workshopAgendaId}/workshop-materials`));
        expect(afterDelete.data).toHaveLength(1);
    });

    test("participant submissions land as pending and follow the agenda school list", async () => {
        const created = await request(`/public/agendas/${workshopAgendaId}/workshop/submissions`, {
            ...jsonInit("POST", {
                title: "Karya Satu",
                description: "Karya tautan peserta satu.",
                linkUrl: "https://drive.google.com/karya-satu",
                schoolName: "sma negeri 1 lumajang"
            }),
            headers: {Cookie: participantOneCookie, "Content-Type": "application/json"}
        });
        const createdBody = await json(created);
        expect(created.status).toBe(201);
        expect(createdBody.data.status).toBe("pending");
        expect(createdBody.data.schoolName).toBe("SMA NEGERI 1 LUMAJANG");
        expect(createdBody.data.userName).toBe("Peserta Satu");
        submissionLinkId = createdBody.data.id;

        const wrongSchool = await request(`/public/agendas/${workshopAgendaId}/workshop/submissions`, {
            ...jsonInit("POST", {
                title: "Karya Sekolah Lain",
                linkUrl: "https://drive.google.com/x",
                schoolName: "SMA TIDAK TERDAFTAR"
            }),
            headers: {Cookie: participantOneCookie, "Content-Type": "application/json"}
        });
        expect(wrongSchool.status).toBe(400);

        const both = await request(`/public/agendas/${workshopAgendaId}/workshop/submissions`, {
            ...jsonInit("POST", {
                title: "Karya Ganda",
                fileUrl: "/uploads/a.pdf",
                linkUrl: "https://drive.google.com/x",
                schoolName: "SMK NEGERI PASIRIAN"
            }),
            headers: {Cookie: participantOneCookie, "Content-Type": "application/json"}
        });
        expect(both.status).toBe(400);

        const neither = await request(`/public/agendas/${workshopAgendaId}/workshop/submissions`, {
            ...jsonInit("POST", {title: "Karya Kosong", schoolName: "SMK NEGERI PASIRIAN"}),
            headers: {Cookie: participantOneCookie, "Content-Type": "application/json"}
        });
        expect(neither.status).toBe(400);

        const anonymous = await request(`/public/agendas/${workshopAgendaId}/workshop/submissions`, jsonInit("POST", {
            title: "Karya Anonim",
            linkUrl: "https://drive.google.com/anon",
            schoolName: "SMK NEGERI PASIRIAN"
        }));
        expect(anonymous.status).toBe(401);

        const form = new FormData();
        form.append("title", "Karya Berkas");
        form.append("description", "Karya berupa berkas unggahan.");
        form.append("schoolName", "SMK NEGERI PASIRIAN");
        form.append("file", new File(["isi karya"], "karya.pdf", {type: "application/pdf"}));
        const uploaded = await request(`/public/agendas/${workshopAgendaId}/workshop/submissions`, {
            method: "POST",
            body: form,
            headers: {Cookie: participantOneCookie}
        });
        const uploadedBody = await json(uploaded);
        expect(uploaded.status).toBe(201);
        expect(uploadedBody.data.status).toBe("pending");
        expect(uploadedBody.data.fileUrl).toContain("/uploads/");
        submissionFileId = uploadedBody.data.id;

        const mine = await json(await request(`/public/agendas/${workshopAgendaId}/workshop/submissions/mine`, {
            headers: {Cookie: participantOneCookie}
        }));
        expect(mine.data).toHaveLength(2);
        expect(mine.data.every((item: any) => item.status === "pending")).toBe(true);

        const otherMine = await json(await request(`/public/agendas/${workshopAgendaId}/workshop/submissions/mine`, {
            headers: {Cookie: participantTwoCookie}
        }));
        expect(otherMine.data).toHaveLength(0);

        const publicView = await json(await request(`/public/agendas/${workshopAgendaId}/workshop`));
        expect(publicView.data.gallery).toHaveLength(0);

        const stats = await json(await adminRequest("/stats"));
        expect(stats.data.pendingWorkshopSubmissions).toBeGreaterThanOrEqual(2);
    });

    test("moderation requires the agendas permission and approval publishes to the gallery", async () => {
        await adminRequest("/editor-permissions", jsonInit("PUT", {permissions: []}));

        const denied = await request(`/workshop-submissions/${submissionLinkId}/status`, {
            ...jsonInit("PUT", {status: "approved"}),
            headers: {Cookie: editorPlainCookie, "Content-Type": "application/json"}
        });
        expect(denied.status).toBe(403);

        const editorStats = await json(await request("/stats", {headers: {Cookie: editorPlainCookie}}));
        expect(editorStats.data.pendingWorkshopSubmissions).toBeUndefined();

        await adminRequest("/editor-permissions", jsonInit("PUT", {permissions: ["agendas"]}));
        const approved = await request(`/workshop-submissions/${submissionLinkId}/status`, {
            ...jsonInit("PUT", {status: "approved"}),
            headers: {Cookie: editorAgendaCookie, "Content-Type": "application/json"}
        });
        const approvedBody = await json(approved);
        expect(approved.status).toBe(200);
        expect(approvedBody.data.status).toBe("approved");

        const publicView = await json(await request(`/public/agendas/${workshopAgendaId}/workshop`));
        expect(publicView.data.gallery).toHaveLength(1);
        expect(publicView.data.gallery[0].title).toBe("Karya Satu");
        expect(publicView.data.gallery[0].userName).toBe("Peserta Satu");
        expect(publicView.data.gallery[0].url).toBe("https://drive.google.com/karya-satu");

        await adminRequest("/editor-permissions", jsonInit("PUT", {permissions: []}));
    });

    test("participants can only delete their own pending submissions", async () => {
        const otherDelete = await request(`/public/agendas/${workshopAgendaId}/workshop/submissions/${submissionFileId}`, {
            method: "DELETE",
            headers: {Cookie: participantTwoCookie}
        });
        expect(otherDelete.status).toBe(403);

        const approvedDelete = await request(`/public/agendas/${workshopAgendaId}/workshop/submissions/${submissionLinkId}`, {
            method: "DELETE",
            headers: {Cookie: participantOneCookie}
        });
        expect(approvedDelete.status).toBe(403);

        const ownDelete = await request(`/public/agendas/${workshopAgendaId}/workshop/submissions/${submissionFileId}`, {
            method: "DELETE",
            headers: {Cookie: participantOneCookie}
        });
        expect(ownDelete.status).toBe(200);

        const mine = await json(await request(`/public/agendas/${workshopAgendaId}/workshop/submissions/mine`, {
            headers: {Cookie: participantOneCookie}
        }));
        expect(mine.data).toHaveLength(1);
        expect(mine.data[0].id).toBe(submissionLinkId);

        const adminDelete = await adminRequest(`/workshop-submissions/${submissionLinkId}`, {method: "DELETE"});
        expect(adminDelete.status).toBe(200);
        const queue = await json(await adminRequest(`/agendas/${workshopAgendaId}/workshop-submissions`));
        expect(queue.data).toHaveLength(0);
    });
});

describe("serambi guru rubric", () => {
    const createdUserIds: number[] = [];
    const createdArticleIds: number[] = [];

    async function createEditor(username: string, editorGroup: string) {
        const created = await json(await adminRequest("/users", jsonInit("POST", {
            name: `Editor ${username}`,
            username,
            // Guru Penulis wajib domain belajar.id (aturan batas domain penulis).
            email: editorGroup === "penulis" ? `${username}@guru.smk.belajar.id` : `${username}@test.local`,
            password: "secret123",
            role: "editor",
            editorGroup,
            majorId: 0
        })));
        createdUserIds.push(created.data.id);
        return {id: created.data.id, cookie: `session=${testToken(created.data.id)}`};
    }

    function asUserJson(cookie: string, path: string, method: string, body: Record<string, unknown>) {
        return request(path, {
            ...jsonInit(method, body),
            headers: {Cookie: cookie, "Content-Type": "application/json"}
        });
    }

    beforeAll(async () => {
        const access = await json(await adminRequest("/editor-permissions", jsonInit("PUT", {
            permissions: [],
            groupPermissions: {penulis: ["articles"], humas: ["articles"]}
        })));
        expect(access.data.groups.some((group: any) => group.key === "penulis" && group.label === "Guru Penulis")).toBe(true);
        expect(access.data.groupPermissions.penulis).toEqual(["articles"]);
    });

    afterAll(async () => {
        for (const id of createdArticleIds) await adminRequest(`/articles/${id}`, {method: "DELETE"});
        for (const id of createdUserIds) await adminRequest(`/users/${id}`, {method: "DELETE"});
        await adminRequest("/editor-permissions", jsonInit("PUT", {permissions: [], groupPermissions: {}}));
    });

    test("migration adds the rubric column and stays idempotent", async () => {
        const {migrate} = await import("../src/db/migrate");
        const {sqlite} = await import("../src/db/client");
        migrate();
        migrate();
        const columns = sqlite.prepare("PRAGMA table_info(articles)").all() as { name: string }[];
        expect(columns.filter((column) => column.name === "rubric")).toHaveLength(1);
    });

    test("penulis editor is forced to serambi and stays draft-only", async () => {
        const penulis = await createEditor("penulistest", "penulis");

        const me = await json(await request("/auth/me", {headers: {Cookie: penulis.cookie}}));
        expect(me.data.editorGroup).toBe("penulis");
        expect(me.data.permissions).toEqual(["articles"]);

        const res = await asUserJson(penulis.cookie, "/articles", "POST", {
            title: "Tulisan Serambi Penulis",
            content: "Refleksi mengajar dari guru penulis.",
            status: "published",
            rubric: "berita"
        });
        const created = await json(res);
        expect(res.status).toBe(201);
        expect(created.data.rubric).toBe("serambi");
        expect(created.data.status).toBe("draft");
        createdArticleIds.push(created.data.id);

        const edited = await json(await asUserJson(penulis.cookie, `/articles/${created.data.id}`, "PUT", {
            title: "Tulisan Serambi Penulis",
            content: "Revisi tulisan.",
            rubric: "berita"
        }));
        expect(edited.data.rubric).toBe("serambi");
    });

    test("admin sets rubric freely and other editors cannot set it", async () => {
        const serambi = await json(await adminRequest("/articles", jsonInit("POST", {
            title: "Artikel Serambi Admin",
            content: "Ditetapkan admin sebagai serambi.",
            status: "published",
            rubric: "serambi"
        })));
        expect(serambi.data.rubric).toBe("serambi");
        createdArticleIds.push(serambi.data.id);

        const plain = await json(await adminRequest("/articles", jsonInit("POST", {
            title: "Artikel Berita Admin",
            content: "Berita resmi sekolah.",
            status: "published"
        })));
        expect(plain.data.rubric).toBe("berita");
        createdArticleIds.push(plain.data.id);

        const moved = await json(await adminRequest(`/articles/${plain.data.id}`, jsonInit("PUT", {
            title: "Artikel Berita Admin",
            content: "Berita resmi sekolah.",
            status: "published",
            rubric: "serambi"
        })));
        expect(moved.data.rubric).toBe("serambi");
        const movedBack = await json(await adminRequest(`/articles/${plain.data.id}`, jsonInit("PUT", {
            title: "Artikel Berita Admin",
            content: "Berita resmi sekolah.",
            status: "published",
            rubric: "berita"
        })));
        expect(movedBack.data.rubric).toBe("berita");

        const humas = await createEditor("humasrubric", "humas");
        const humasCreated = await json(await asUserJson(humas.cookie, "/articles", "POST", {
            title: "Berita Editor Humas Rubrik",
            content: "Editor lain tidak menetapkan rubrik.",
            rubric: "serambi"
        }));
        expect(humasCreated.data.rubric).toBe("berita");
        createdArticleIds.push(humasCreated.data.id);

        const humasEdited = await json(await asUserJson(humas.cookie, `/articles/${serambi.data.id}`, "PUT", {
            title: "Artikel Serambi Admin",
            content: "Disunting editor humas.",
            rubric: "berita"
        }));
        expect(humasEdited.data.rubric).toBe("serambi");
    });

    test("public lists separate serambi from berita and detail serves serambi", async () => {
        const serambiPublished = await json(await adminRequest("/articles", jsonInit("POST", {
            title: "Serambi Terbit Publik",
            slug: "serambi-terbit-publik",
            content: "Tulisan guru yang sudah terbit.",
            status: "published",
            rubric: "serambi",
            publishedAt: "2026-12-02"
        })));
        createdArticleIds.push(serambiPublished.data.id);

        const serambiDraft = await json(await adminRequest("/articles", jsonInit("POST", {
            title: "Serambi Draf Publik",
            slug: "serambi-draf-publik",
            content: "Masih draf.",
            status: "draft",
            rubric: "serambi"
        })));
        createdArticleIds.push(serambiDraft.data.id);

        const beritaPublished = await json(await adminRequest("/articles", jsonInit("POST", {
            title: "Berita Terbit Publik",
            slug: "berita-terbit-publik",
            content: "Berita resmi yang sudah terbit.",
            status: "published",
            rubric: "berita",
            publishedAt: "2026-12-01"
        })));
        createdArticleIds.push(beritaPublished.data.id);

        const beritaList = await json(await request("/public/articles"));
        const beritaSlugs = beritaList.data.map((row: any) => row.slug);
        expect(beritaSlugs).toContain("berita-terbit-publik");
        expect(beritaSlugs).not.toContain("serambi-terbit-publik");
        expect(beritaSlugs).not.toContain("serambi-draf-publik");

        const serambiList = await json(await request("/public/serambi"));
        const serambiSlugs = serambiList.data.map((row: any) => row.slug);
        expect(serambiSlugs).toContain("serambi-terbit-publik");
        expect(serambiSlugs).not.toContain("serambi-draf-publik");
        expect(serambiSlugs).not.toContain("berita-terbit-publik");
        const first = serambiList.data.find((row: any) => row.slug === "serambi-terbit-publik");
        expect(first.rubric).toBe("serambi");
        expect(first).toHaveProperty("authorName");

        const detail = await json(await request("/public/articles/serambi-terbit-publik"));
        expect(detail.data.slug).toBe("serambi-terbit-publik");
        expect(detail.data.rubric).toBe("serambi");
    });
});

describe("penulis email domain restriction", () => {
    const createdUserIds: number[] = [];
    const createdArticleIds: number[] = [];

    async function createUserOk(body: Record<string, unknown>) {
        const res = await adminRequest("/users", jsonInit("POST", body));
        const created = await json(res);
        expect(res.status).toBe(201);
        createdUserIds.push(created.data.id);
        return created.data;
    }

    function asUserJson(cookie: string, path: string, method: string, body: Record<string, unknown>) {
        return request(path, {
            ...jsonInit(method, body),
            headers: {Cookie: cookie, "Content-Type": "application/json"}
        });
    }

    beforeAll(async () => {
        await adminRequest("/editor-permissions", jsonInit("PUT", {
            permissions: [],
            groupPermissions: {penulis: ["articles"]}
        }));
    });

    afterAll(async () => {
        for (const id of createdArticleIds) await adminRequest(`/articles/${id}`, {method: "DELETE"});
        for (const id of createdUserIds) await adminRequest(`/users/${id}`, {method: "DELETE"});
        await adminRequest("/editor-permissions", jsonInit("PUT", {permissions: [], groupPermissions: {}}));
    });

    test("creating a penulis with a non-belajar email is rejected", async () => {
        const res = await adminRequest("/users", jsonInit("POST", {
            name: "Penulis Gmail",
            username: "penulisgmail",
            email: "penulisgmail@gmail.com",
            password: "secret123",
            role: "editor",
            editorGroup: "penulis",
            majorId: 0
        }));
        const body = await json(res);
        expect(res.status).toBe(400);
        expect(body.ok).toBe(false);
        expect(body.error.message).toBe("Akun Guru Penulis harus memakai email @guru.smk.belajar.id atau @guru.sma.belajar.id");
    });

    test("creating a penulis with belajar.id domains succeeds, case-insensitively", async () => {
        await createUserOk({
            name: "Penulis SMK",
            username: "penulissmk",
            email: "penulissmk@guru.smk.belajar.id",
            password: "secret123",
            role: "editor",
            editorGroup: "penulis",
            majorId: 0
        });
        await createUserOk({
            name: "Penulis SMA",
            username: "penulissma",
            email: "penulissma@guru.sma.belajar.id",
            password: "secret123",
            role: "editor",
            editorGroup: "penulis",
            majorId: 0
        });
        await createUserOk({
            name: "Penulis Kapital",
            username: "penuliskapital",
            email: "PenulisKapital@GURU.SMK.BELAJAR.ID",
            password: "secret123",
            role: "editor",
            editorGroup: "penulis",
            majorId: 0
        });
    });

    test("promoting to penulis validates the resulting email; other groups stay unrestricted", async () => {
        const humas = await createUserOk({
            name: "Humas Gmail",
            username: "humasgmail",
            email: "humasgmail@gmail.com",
            password: "secret123",
            role: "editor",
            editorGroup: "humas",
            majorId: 0
        });

        const promote = await adminRequest(`/users/${humas.id}`, jsonInit("PUT", {editorGroup: "penulis"}));
        const promoteBody = await json(promote);
        expect(promote.status).toBe(400);
        expect(promoteBody.error.message).toContain("@guru.sma.belajar.id");

        const fixed = await json(await adminRequest(`/users/${humas.id}`, jsonInit("PUT", {
            editorGroup: "penulis",
            email: "humasgmail@guru.sma.belajar.id"
        })));
        expect(fixed.data.editorGroup).toBe("penulis");
        expect(fixed.data.email).toBe("humasgmail@guru.sma.belajar.id");
    });

    test("changing a penulis email to a non-belajar domain is rejected, leaving penulis is allowed", async () => {
        const penulis = await createUserOk({
            name: "Penulis Pindah",
            username: "penulispindah",
            email: "penulispindah@guru.smk.belajar.id",
            password: "secret123",
            role: "editor",
            editorGroup: "penulis",
            majorId: 0
        });

        const changeEmail = await adminRequest(`/users/${penulis.id}`, jsonInit("PUT", {email: "penulispindah@gmail.com"}));
        expect(changeEmail.status).toBe(400);

        const moved = await json(await adminRequest(`/users/${penulis.id}`, jsonInit("PUT", {
            email: "penulispindah@gmail.com",
            editorGroup: "humas"
        })));
        expect(moved.data.editorGroup).toBe("humas");
        expect(moved.data.email).toBe("penulispindah@gmail.com");
    });

    test("article writes are blocked for a penulis with a disallowed domain seeded in the database", async () => {
        const {sqlite} = await import("../src/db/client");
        const info = sqlite.prepare(
            "INSERT INTO users (name, username, email, password, role, editor_group, major_id) VALUES (?, ?, ?, ?, 'editor', 'penulis', 0)"
        ).run("Penulis Liar", "penulisliar", "penulisliar@gmail.com", "seeded");
        const liarId = Number(info.lastInsertRowid);
        createdUserIds.push(liarId);
        const liarCookie = `session=${testToken(liarId)}`;

        const blockedCreate = await asUserJson(liarCookie, "/articles", "POST", {
            title: "Tulisan Domain Liar",
            content: "Tidak boleh menulis dari domain liar."
        });
        expect(blockedCreate.status).toBe(403);
        const blockedBody = await json(blockedCreate);
        expect(blockedBody.error.message).toContain("@guru.smk.belajar.id");

        const penulis = await createUserOk({
            name: "Penulis Sah",
            username: "penulissah",
            email: "penulissah@guru.smk.belajar.id",
            password: "secret123",
            role: "editor",
            editorGroup: "penulis",
            majorId: 0
        });
        const okRes = await asUserJson(`session=${testToken(penulis.id)}`, "/articles", "POST", {
            title: "Tulisan Penulis Sah",
            content: "Domain belajar.id boleh menulis.",
            status: "published",
            rubric: "berita"
        });
        const created = await json(okRes);
        expect(okRes.status).toBe(201);
        expect(created.data.rubric).toBe("serambi");
        expect(created.data.status).toBe("draft");
        createdArticleIds.push(created.data.id);

        const blockedEdit = await asUserJson(liarCookie, `/articles/${created.data.id}`, "PUT", {
            title: "Tulisan Penulis Sah",
            content: "Disunting domain liar."
        });
        expect(blockedEdit.status).toBe(403);
    });
});

describe("berita jurusan (penanda jurusan artikel)", () => {
    const createdUserIds: number[] = [];
    const createdArticleIds: number[] = [];
    let majorAId = 0;
    let majorBId = 0;

    async function createEditor(username: string, editorGroup: string, majorId = 0) {
        const created = await json(await adminRequest("/users", jsonInit("POST", {
            name: `Editor ${username}`,
            username,
            email: `${username}@test.local`,
            password: "secret123",
            role: "editor",
            editorGroup,
            majorId
        })));
        createdUserIds.push(created.data.id);
        return {id: created.data.id, cookie: `session=${testToken(created.data.id)}`};
    }

    function asUserJson(cookie: string, path: string, method: string, body: Record<string, unknown>) {
        return request(path, {
            ...jsonInit(method, body),
            headers: {Cookie: cookie, "Content-Type": "application/json"}
        });
    }

    async function adminArticle(body: Record<string, unknown>) {
        const created = await json(await adminRequest("/articles", jsonInit("POST", body)));
        createdArticleIds.push(created.data.id);
        return created.data;
    }

    beforeAll(async () => {
        await adminRequest("/editor-permissions", jsonInit("PUT", {
            permissions: [],
            groupPermissions: {konsentrasi: ["articles", "majors"], humas: ["articles"]}
        }));
        const majorA = await json(await adminRequest("/majors", jsonInit("POST", {name: "Jurusan Berita A"})));
        const majorB = await json(await adminRequest("/majors", jsonInit("POST", {name: "Jurusan Berita B"})));
        majorAId = majorA.data.id;
        majorBId = majorB.data.id;
    });

    afterAll(async () => {
        for (const id of createdArticleIds) await adminRequest(`/articles/${id}`, {method: "DELETE"});
        for (const id of createdUserIds) await adminRequest(`/users/${id}`, {method: "DELETE"});
        if (majorAId) {
            await adminRequest(`/majors/${majorAId}`, {method: "DELETE"});
        }
        if (majorBId) {
            await adminRequest(`/majors/${majorBId}`, {method: "DELETE"});
        }
        await adminRequest("/editor-permissions", jsonInit("PUT", {permissions: [], groupPermissions: {}}));
    });

    test("migration adds the major_id column and stays idempotent", async () => {
        const {migrate} = await import("../src/db/migrate");
        const {sqlite} = await import("../src/db/client");
        migrate();
        migrate();
        const columns = sqlite.prepare("PRAGMA table_info(articles)").all() as { name: string }[];
        expect(columns.filter((column) => column.name === "major_id")).toHaveLength(1);
    });

    test("konsentrasi editor with a major is forced to tag the own major", async () => {
        const editor = await createEditor("konsentrasijurusan", "konsentrasi", majorAId);

        const res = await asUserJson(editor.cookie, "/articles", "POST", {
            title: "Berita Jurusan Konsentrasi",
            content: "Kegiatan jurusan sendiri.",
            status: "published",
            majorId: majorBId
        });
        const created = await json(res);
        expect(res.status).toBe(201);
        expect(created.data.majorId).toBe(majorAId);
        expect(created.data.status).toBe("draft");
        createdArticleIds.push(created.data.id);

        const editedOther = await json(await asUserJson(editor.cookie, `/articles/${created.data.id}`, "PUT", {
            title: "Berita Jurusan Konsentrasi",
            content: "Revisi isi.",
            majorId: majorBId
        }));
        expect(editedOther.data.majorId).toBe(majorAId);

        const editedCleared = await json(await asUserJson(editor.cookie, `/articles/${created.data.id}`, "PUT", {
            title: "Berita Jurusan Konsentrasi",
            content: "Revisi isi lagi.",
            majorId: ""
        }));
        expect(editedCleared.data.majorId).toBe(majorAId);
    });

    test("konsentrasi editor without a major cannot set a major", async () => {
        const editor = await createEditor("konsentrasibebas", "konsentrasi", 0);

        const created = await json(await asUserJson(editor.cookie, "/articles", "POST", {
            title: "Berita Konsentrasi Tanpa Jurusan",
            content: "Tidak terikat jurusan mana pun.",
            majorId: majorAId
        }));
        expect(created.data.majorId).toBeNull();
        createdArticleIds.push(created.data.id);
    });

    test("admin can set and clear a major; unknown major ids become none", async () => {
        const tagged = await adminArticle({
            title: "Berita Ditandai Admin",
            content: "Ditandai jurusan oleh admin.",
            status: "published",
            majorId: majorAId
        });
        expect(tagged.majorId).toBe(majorAId);

        const cleared = await json(await adminRequest(`/articles/${tagged.id}`, jsonInit("PUT", {
            title: "Berita Ditandai Admin",
            content: "Ditandai jurusan oleh admin.",
            status: "published",
            majorId: ""
        })));
        expect(cleared.data.majorId).toBeNull();

        const unknownOnUpdate = await json(await adminRequest(`/articles/${tagged.id}`, jsonInit("PUT", {
            title: "Berita Ditandai Admin",
            content: "Ditandai jurusan oleh admin.",
            status: "published",
            majorId: 999999
        })));
        expect(unknownOnUpdate.data.majorId).toBeNull();

        const unknownOnCreate = await adminArticle({
            title: "Berita Jurusan Tidak Dikenal",
            content: "Id jurusan tidak ada.",
            majorId: 999999
        });
        expect(unknownOnCreate.majorId).toBeNull();
    });

    test("other editors cannot set a major and their updates preserve it", async () => {
        const humas = await createEditor("humasjurusan", "humas");

        const created = await json(await asUserJson(humas.cookie, "/articles", "POST", {
            title: "Berita Humas Jurusan",
            content: "Editor humas tidak menetapkan jurusan.",
            majorId: majorAId
        }));
        expect(created.data.majorId).toBeNull();
        createdArticleIds.push(created.data.id);

        const tagged = await adminArticle({
            title: "Berita Terbit Bertanda Jurusan",
            content: "Sudah ditandai admin.",
            status: "published",
            majorId: majorAId
        });
        const edited = await json(await asUserJson(humas.cookie, `/articles/${tagged.id}`, "PUT", {
            title: "Berita Terbit Bertanda Jurusan",
            content: "Disunting editor humas."
        }));
        expect(edited.data.majorId).toBe(majorAId);
    });

    test("public major news returns only published berita of that major, max 3 newest first", async () => {
        await adminArticle({
            title: "BJ A Lama",
            slug: "bj-a-lama",
            content: "Terlama.",
            status: "published",
            rubric: "berita",
            majorId: majorAId,
            publishedAt: "2026-11-30"
        });
        await adminArticle({
            title: "BJ A Kedua",
            slug: "bj-a-kedua",
            content: "Kedua terbaru.",
            status: "published",
            rubric: "berita",
            majorId: majorAId,
            publishedAt: "2026-12-01"
        });
        await adminArticle({
            title: "BJ A Tengah",
            slug: "bj-a-tengah",
            content: "Tengah.",
            status: "published",
            rubric: "berita",
            majorId: majorAId,
            publishedAt: "2026-12-02"
        });
        await adminArticle({
            title: "BJ A Baru",
            slug: "bj-a-baru",
            content: "Terbaru.",
            status: "published",
            rubric: "berita",
            majorId: majorAId,
            publishedAt: "2026-12-03"
        });
        await adminArticle({
            title: "BJ A Draf",
            slug: "bj-a-draf",
            content: "Masih draf.",
            status: "draft",
            rubric: "berita",
            majorId: majorAId,
            publishedAt: "2026-12-04"
        });
        await adminArticle({
            title: "BJ A Serambi",
            slug: "bj-a-serambi",
            content: "Tulisan serambi bertanda jurusan.",
            status: "published",
            rubric: "serambi",
            majorId: majorAId,
            publishedAt: "2026-12-05"
        });
        await adminArticle({
            title: "BJ B",
            slug: "bj-b",
            content: "Jurusan lain.",
            status: "published",
            rubric: "berita",
            majorId: majorBId,
            publishedAt: "2026-12-03"
        });
        await adminArticle({
            title: "BJ Tanpa Jurusan",
            slug: "bj-tanpa-jurusan",
            content: "Tanpa tanda jurusan.",
            status: "published",
            rubric: "berita",
            publishedAt: "2026-12-03"
        });

        const newsA = await json(await request(`/public/majors/${majorAId}/news`));
        expect(newsA.data.map((row: any) => row.slug)).toEqual(["bj-a-baru", "bj-a-tengah", "bj-a-kedua"]);
        for (const row of newsA.data) expect(row.majorId).toBe(majorAId);

        const newsB = await json(await request(`/public/majors/${majorBId}/news`));
        expect(newsB.data.map((row: any) => row.slug)).toEqual(["bj-b"]);

        const detail = await json(await request("/public/articles/bj-a-baru"));
        expect(detail.data.majorId).toBe(majorAId);

        const beritaList = await json(await request("/public/articles"));
        const listed = beritaList.data.find((row: any) => row.slug === "bj-a-baru");
        expect(listed.majorId).toBe(majorAId);
    });
});

describe("hapus berita milik sendiri (kepemilikan artikel)", () => {
    const createdUserIds: number[] = [];
    const createdArticleIds: number[] = [];
    let owner: { id: number; cookie: string; name: string };
    let other: { id: number; cookie: string; name: string };

    async function createEditor(username: string, name: string) {
        const created = await json(await adminRequest("/users", jsonInit("POST", {
            name,
            username,
            email: `${username}@test.local`,
            password: "secret123",
            role: "editor",
            editorGroup: "humas",
            majorId: 0
        })));
        createdUserIds.push(created.data.id);
        return {id: created.data.id, cookie: `session=${testToken(created.data.id)}`, name};
    }

    function asUser(cookie: string, path: string, init: RequestInit = {}) {
        return request(path, {
            ...init,
            headers: {Cookie: cookie, ...(init.headers || {})}
        });
    }

    function asUserJson(cookie: string, path: string, method: string, body: Record<string, unknown>) {
        return asUser(cookie, path, {
            ...jsonInit(method, body),
            headers: {Cookie: cookie, "Content-Type": "application/json"}
        });
    }

    async function editorArticle(cookie: string, title: string) {
        const res = await asUserJson(cookie, "/articles", "POST", {title, content: "Isi berita untuk uji hapus."});
        const created = await json(res);
        expect(res.status).toBe(201);
        createdArticleIds.push(created.data.id);
        return created.data;
    }

    async function adminArticle(title: string) {
        const created = await json(await adminRequest("/articles", jsonInit("POST", {
            title,
            content: "Isi berita untuk uji hapus.",
            status: "published"
        })));
        createdArticleIds.push(created.data.id);
        return created.data;
    }

    beforeAll(async () => {
        await adminRequest("/editor-permissions", jsonInit("PUT", {
            permissions: [],
            groupPermissions: {humas: ["articles"]}
        }));
        owner = await createEditor("pemilikhapus", "Editor Pemilik Hapus");
        other = await createEditor("editorlainhapus", "Editor Lain Hapus");
    });

    afterAll(async () => {
        for (const id of createdArticleIds) await adminRequest(`/articles/${id}`, {method: "DELETE"});
        for (const id of createdUserIds) await adminRequest(`/users/${id}`, {method: "DELETE"});
        await adminRequest("/editor-permissions", jsonInit("PUT", {permissions: [], groupPermissions: {}}));
    });

    test("editor deletes their own article", async () => {
        const article = await editorArticle(owner.cookie, "Berita Milik Sendiri Untuk Dihapus");
        expect(article.authorName).toBe(owner.name);

        const res = await asUser(owner.cookie, `/articles/${article.id}`, {method: "DELETE"});
        const body = await json(res);
        expect(res.status).toBe(200);
        expect(body.data.deleted).toBe(true);

        const after = await adminRequest(`/articles/${article.id}`);
        expect(after.status).toBe(404);
    });

    test("editor cannot delete another editor's article", async () => {
        const article = await editorArticle(other.cookie, "Berita Editor Lain Tidak Boleh Dihapus");
        expect(article.authorName).toBe(other.name);

        const res = await asUser(owner.cookie, `/articles/${article.id}`, {method: "DELETE"});
        const body = await json(res);
        expect(res.status).toBe(403);
        expect(body.error.message).toBe("Editor hanya dapat menghapus berita yang ditulis sendiri");

        const after = await adminRequest(`/articles/${article.id}`);
        expect(after.status).toBe(200);
    });

    test("editor cannot delete an admin-authored article", async () => {
        const article = await adminArticle("Berita Admin Tidak Boleh Dihapus Editor");
        expect(article.authorName).toBeTruthy();
        expect(article.authorName).not.toBe(owner.name);

        const res = await asUser(owner.cookie, `/articles/${article.id}`, {method: "DELETE"});
        const body = await json(res);
        expect(res.status).toBe(403);
        expect(body.error.message).toBe("Editor hanya dapat menghapus berita yang ditulis sendiri");

        const after = await adminRequest(`/articles/${article.id}`);
        expect(after.status).toBe(200);
    });

    test("editor cannot delete an article with no recorded author", async () => {
        const article = await adminArticle("Berita Tanpa Penulis Tidak Boleh Dihapus Editor");
        // Kolom author_name NOT NULL DEFAULT '' di skema saat ini, jadi keadaan
        // "tanpa penulis" terwakili oleh string kosong; penjaga server menolak
        // null maupun kosong dengan aturan yang sama.
        const {sqlite} = await import("../src/db/client");
        sqlite.run("UPDATE articles SET author_name = '' WHERE id = ?", [article.id]);

        const res = await asUser(owner.cookie, `/articles/${article.id}`, {method: "DELETE"});
        const body = await json(res);
        expect(res.status).toBe(403);
        expect(body.error.message).toBe("Editor hanya dapat menghapus berita yang ditulis sendiri");

        const after = await adminRequest(`/articles/${article.id}`);
        expect(after.status).toBe(200);
    });

    test("admin deletes an editor's article", async () => {
        const article = await editorArticle(owner.cookie, "Berita Editor Dihapus Admin");

        const res = await adminRequest(`/articles/${article.id}`, {method: "DELETE"});
        const body = await json(res);
        expect(res.status).toBe(200);
        expect(body.data.deleted).toBe(true);

        const after = await adminRequest(`/articles/${article.id}`);
        expect(after.status).toBe(404);
    });
});
