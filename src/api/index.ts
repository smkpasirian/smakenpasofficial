import {createHmac, randomBytes, timingSafeEqual} from "node:crypto";
import {and, asc, desc, eq, sql} from "drizzle-orm";
import {Hono} from "hono";
import {getCookie, setCookie} from "hono/cookie";
import {db, sqlite} from "../db/client";
import {
    agendaRegistrations,
    agendas,
    announcements,
    articleComments,
    articleReactions,
    articles,
    banners,
    complaints,
    downloads,
    facilities,
    files,
    galleries,
    galleryItems,
    majors,
    messages,
    schoolProfile,
    schoolSettings,
    studentAgendas,
    studentAnnouncements,
    studentInfos,
    studentServices,
    teachers,
    testimonials,
    users,
    workshopMaterials,
    workshopSubmissions
} from "../db/schema";
import {storageMode, storeUploadedFile} from "../lib/storage";
import {
    fail,
    hashPassword,
    normalizeBulletList,
    normalizeTeacherImportRow,
    ok,
    parseCsv,
    pick,
    resolveGoogleSheetCsvUrl,
    slugify,
    socialProfileUrl
} from "../lib/utils";
import {
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI,
    TOKEN_SECRET,
    WEB_URL,
    WORDPRESS_URL
} from "../constant";

type AnyTable = any;

const googleAuthUrl = "https://accounts.google.com/o/oauth2/v2/auth";
const googleTokenUrl = "https://oauth2.googleapis.com/token";
const googleUserInfoUrl = "https://www.googleapis.com/oauth2/v3/userinfo";
const wilayahApiBase = "https://emsifa.github.io/api-wilayah-indonesia/api";
const defaultWordpressUrl = WORDPRESS_URL;
const lumajangDistrictFallback = [
    {id: "3508010", name: "TEMPURSARI"},
    {id: "3508020", name: "PRONOJIWO"},
    {id: "3508030", name: "CANDIPURO"},
    {id: "3508040", name: "PASIRIAN"},
    {id: "3508050", name: "TEMPEH"},
    {id: "3508060", name: "LUMAJANG"},
    {id: "3508061", name: "SUMBERSUKO"},
    {id: "3508070", name: "TEKUNG"},
    {id: "3508080", name: "KUNIR"},
    {id: "3508090", name: "YOSOWILANGUN"},
    {id: "3508100", name: "ROWOKANGKUNG"},
    {id: "3508110", name: "JATIROTO"},
    {id: "3508120", name: "RANDUAGUNG"},
    {id: "3508130", name: "SUKODONO"},
    {id: "3508140", name: "PADANG"},
    {id: "3508150", name: "PASRUJAMBE"},
    {id: "3508160", name: "SENDURO"},
    {id: "3508170", name: "GUCIALIT"},
    {id: "3508180", name: "KEDUNGJAJANG"},
    {id: "3508190", name: "KLAKAH"},
    {id: "3508200", name: "RANUYOSO"}
];
const editorFeatureKeys = [
    "settings", "profile", "banners", "majors", "teachers", "facilities", "galleries", "galleryItems",
    "agendas", "announcements", "articles", "comments", "agendaRegistrations", "studentInfos", "studentServices", "studentAnnouncements", "studentAgendas",
    "downloads", "messages", "complaints", "testimonials", "upload"
] as const;

const editorGroups = [
    {key: "humas", label: "Waka Humas"},
    {key: "kurikulum", label: "Waka Kurikulum"},
    {key: "kesiswaan", label: "Waka Kesiswaan"},
    {key: "sarpras", label: "Waka Sarpras"},
    {key: "konsentrasi", label: "Ketua Konsentrasi Keahlian"},
    {key: "tu", label: "Tata Usaha"},
    {key: "penulis", label: "Guru Penulis"}
] as const;

const editorGroupKeys: string[] = editorGroups.map((group) => group.key);

// Kelompok Guru Penulis (Serambi Guru) hanya boleh memakai akun belajar.id
// guru resmi: domain email harus persis salah satu domain ini (tanpa
// pencocokan subdomain). Kelompok editor lain dan admin tidak dibatasi.
const penulisEmailDomains = ["guru.smk.belajar.id", "guru.sma.belajar.id"];
const penulisDomainMessage = "Akun Guru Penulis harus memakai email @guru.smk.belajar.id atau @guru.sma.belajar.id";

function emailDomain(value: unknown) {
    const email = String(value || "").trim().toLowerCase();
    const at = email.lastIndexOf("@");
    return at >= 0 ? email.slice(at + 1) : "";
}

function isPenulisEmailAllowed(value: unknown) {
    return penulisEmailDomains.includes(emailDomain(value));
}

// Resource yang punya status publikasi: editor hanya boleh menyimpan sebagai draft.
const editorDraftOnlyResources = new Set([
    "articles", "announcements", "studentInfos", "studentAnnouncements", "agendas", "studentAgendas"
]);

const tableFields = {
    majors: ["name", "slug", "fieldCategory", "profileMarkdown", "profileCtaLabel", "profileCtaUrl", "instagram", "tiktok", "facebook", "youtube", "description", "competencies", "careerProspects", "practiceFacilities", "productiveTeachers", "achievements", "imageUrl", "isFeatured"],
    teachers: ["name", "photoUrl", "position", "subject", "expertise", "status"],
    facilities: ["name", "description", "imageUrl", "isFeatured"],
    galleries: ["title", "slug", "category", "description", "coverUrl", "albumUrl", "showOnHome"],
    galleryItems: ["galleryId", "type", "title", "fileUrl", "youtubeUrl", "isFeatured"],
    agendas: ["title", "startDate", "endDate", "location", "description", "status", "registrationEnabled", "registrationSchools", "workshopEnabled"],
    agendaRegistrations: ["agendaId", "schoolName", "participantName"],
    announcements: ["title", "content", "isPriority", "attachmentUrl", "status", "publishedAt"],
    articles: ["title", "slug", "excerpt", "content", "coverUrl", "status", "rubric", "category", "majorId", "publishedAt"],
    comments: ["articleId", "userId", "name", "body", "status"],
    studentInfos: ["title", "category", "content", "isPriority", "attachmentUrl", "status", "publishedAt"],
    studentServices: ["title", "description", "url", "icon", "sortOrder", "isActive"],
    studentAnnouncements: ["title", "content", "isPriority", "attachmentUrl", "status", "publishedAt"],
    studentAgendas: ["title", "startDate", "endDate", "location", "description", "registrationUrl", "status"],
    downloads: ["title", "category", "description", "fileUrl", "fileType", "fileSize"],
    banners: ["title", "subtitle", "imageUrl", "ctaLabel", "ctaUrl", "sortOrder", "isActive"],
    messages: ["name", "email", "phone", "subject", "message", "status"],
    complaints: ["name", "reporterRole", "classOrUnit", "phone", "email", "category", "title", "complaint", "attachmentUrl", "expectation", "status"],
    testimonials: ["name", "graduationYear", "occupation", "photoUrl", "whatsapp", "telegram", "instagram", "tiktok", "facebook", "youtube", "message", "status"]
} as const;

function sign(value: string) {
    return createHmac("sha256", TOKEN_SECRET).update(value).digest("hex");
}

function createToken(userId: number) {
    const payload = `${userId}.${Date.now()}`;
    return `${payload}.${sign(payload)}`;
}

function oauthRedirectUri(c: any) {
    if (GOOGLE_REDIRECT_URI) {
        return GOOGLE_REDIRECT_URI;
    }
    const url = new URL(c.req.url);
    return `${url.origin}/api/auth/google/callback`;
}

function googleOauthConfigured() {
    return Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);
}

function createOauthState() {
    return randomBytes(24).toString("hex");
}

async function adminUserForGoogleEmail(email = "") {
    const normalized = String(email || "").trim().toLowerCase();
    if (!normalized) {
        return null;
    }
    const user = await db.select().from(users).where(eq(users.email, normalized)).get();
    if (!user || (user.role !== "admin" && user.role !== "editor")) {
        return null;
    }
    return user;
}

function safeRedirectPath(value: unknown, fallback = "/") {
    const input = String(value || "").trim();
    if (!input || !input.startsWith("/") || input.startsWith("//") || input.startsWith("/api/")) {
        return fallback;
    }
    return input;
}

function makeUsernameFromEmail(email: string) {
    const prefix = email.split("@")[0] || "user";
    return slugify(prefix).replace(/-/g, ".") || "user";
}

async function uniqueUsername(base: string) {
    const seed = base || "user";
    let candidate = seed;
    let suffix = 1;
    while (await db.select({id: users.id}).from(users).where(eq(users.username, candidate)).get()) {
        suffix += 1;
        candidate = `${seed}.${suffix}`;
    }
    return candidate;
}

function publicUserPayload(user: any) {
    return {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        role: user.role,
        address: user.address || "",
        districtId: user.districtId || "",
        districtName: user.districtName || "",
        villageId: user.villageId || "",
        villageName: user.villageName || "",
        whatsapp: user.whatsapp || "",
        profileCompleted: Boolean(user.profileCompleted)
    };
}

async function userForPublicGoogleProfile(profile: { email?: string; name?: string; sub?: string }) {
    const email = String(profile.email || "").trim().toLowerCase();
    if (!email) {
        return null;
    }
    const existing = await db.select().from(users).where(eq(users.email, email)).get();
    const now = new Date().toISOString();
    if (existing) {
        const [row] = await db.update(users).set({
            googleSub: String(profile.sub || existing.googleSub || ""),
            lastLoginAt: now
        } as never).where(eq(users.id, existing.id)).returning();
        return row;
    }
    const name = String(profile.name || email.split("@")[0] || "Pengguna").trim();
    const [row] = await db.insert(users).values({
        name,
        username: await uniqueUsername(makeUsernameFromEmail(email)),
        email,
        password: await hashPassword(randomBytes(18).toString("hex")),
        role: "user",
        googleSub: String(profile.sub || ""),
        lastLoginAt: now
    } as never).returning();
    return row;
}

async function fetchWilayah(path: string, fallback: Array<Record<string, string>> = []) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    try {
        const response = await fetch(`${wilayahApiBase}/${path}`, {signal: controller.signal});
        if (!response.ok) {
            return fallback;
        }
        const rows = await response.json();
        return Array.isArray(rows) ? rows : fallback;
    } catch {
        return fallback;
    } finally {
        clearTimeout(timeout);
    }
}

// Data pribadi pimpinan tidak boleh ikut terkirim ke endpoint publik.
const privateIdentityKeys = [
    "principalIdentityBirth", "principalIdentityAddress", "principalIdentityPhone",
    "Tempat & Tanggal Lahir", "Alamat", "Telepon Rumah/HP", "Telepon", "No. HP", "Nomor HP"
];

function publicProfile(profile: any) {
    if (!profile) {
        return profile;
    }
    const identity = {...(profile.identity || {})};
    privateIdentityKeys.forEach((key) => {
        delete identity[key];
    });
    return {...profile, identity};
}

function stripHtml(value: unknown) {
    return String(value || "")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&#8211;|&ndash;/g, "-")
        .replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"')
        .replace(/&#8217;|&rsquo;/g, "'")
        .replace(/&amp;/g, "&")
        .replace(/\s+/g, " ")
        .trim();
}

function wordpressCandidates(input: string) {
    const raw = String(input || defaultWordpressUrl).trim() || defaultWordpressUrl;
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    try {
        const url = new URL(normalized);
        const pathParts = url.pathname.split("/").filter(Boolean);
        const blogIndex = pathParts.indexOf("blog");
        const blogBase = blogIndex >= 0 ? `${url.origin}/${pathParts.slice(0, blogIndex + 1).join("/")}` : "";
        return Array.from(new Set([
            normalized.replace(/\/$/, ""),
            blogBase,
            url.origin,
            defaultWordpressUrl
        ].filter(Boolean)));
    } catch {
        return [defaultWordpressUrl];
    }
}

function verifyToken(token = "") {
    const parts = token.split(".");
    if (parts.length !== 3) {
        return null;
    }
    const payload = `${parts[0]}.${parts[1]}`;
    const expected = Buffer.from(sign(payload));
    const actual = Buffer.from(parts[2]);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
        return null;
    }
    return Number(parts[0]);
}

function normalizeBody(resource: keyof typeof tableFields, body: Record<string, unknown>) {
    const data = pick(body, [...tableFields[resource]]);
    if ("name" in data && !("slug" in data) && (resource === "majors")) {
        data.slug = slugify(String(data.name));
    }
    if ("title" in data && !("slug" in data) && resource === "galleries") {
        data.slug = slugify(String(data.title));
    }
    if ("title" in data && resource === "articles" && !String(data.slug || "").trim()) {
        data.slug = slugify(String(data.title));
    }
    if (resource === "majors") {
        if ("instagram" in data) {
            data.instagram = socialProfileUrl("instagram", String(data.instagram || ""));
        }
        if ("tiktok" in data) {
            data.tiktok = socialProfileUrl("tiktok", String(data.tiktok || ""));
        }
        if ("facebook" in data) {
            data.facebook = socialProfileUrl("facebook", String(data.facebook || ""));
        }
        if ("youtube" in data) {
            data.youtube = socialProfileUrl("youtube", String(data.youtube || ""));
        }
    }
    if (resource === "articles" && "rubric" in data) {
        data.rubric = String(data.rubric || "").trim().toLowerCase() === "serambi" ? "serambi" : "berita";
    }
    if (resource === "articles" && "category" in data) {
        const category = String(data.category || "").trim();
        data.category = ["Prestasi", "Kegiatan", "Pengumuman", "Umum"].includes(category) ? category : "Umum";
    }
    if (resource === "articles" && "majorId" in data) {
        // Jurusan terkait bersifat opsional: nilai kosong/0/tidak valid = tanpa jurusan (null).
        const majorId = normalizeMajorId(data.majorId);
        data.majorId = majorId > 0 ? majorId : null;
    }
    if (resource === "testimonials") {
        data.whatsapp = socialProfileUrl("whatsapp", String(data.whatsapp || ""));
        data.telegram = socialProfileUrl("telegram", String(data.telegram || ""));
        data.instagram = socialProfileUrl("instagram", String(data.instagram || ""));
        data.tiktok = socialProfileUrl("tiktok", String(data.tiktok || ""));
        data.facebook = socialProfileUrl("facebook", String(data.facebook || ""));
        data.youtube = socialProfileUrl("youtube", String(data.youtube || ""));
    }
    if ("status" in data) {
        const raw = String(data.status || "").trim().toLowerCase();
        if (resource === "agendas" || resource === "studentAgendas") {
            data.status = raw === "draft" || raw === "cancelled" ? raw : "scheduled";
        } else if (resource === "announcements" || resource === "studentAnnouncements" || resource === "studentInfos") {
            data.status = raw === "draft" || raw === "archived" ? raw : "active";
        } else if (resource === "articles") {
            data.status = raw === "published" || raw === "archived" ? raw : "draft";
        } else if (resource === "teachers") {
            data.status = raw === "inactive" ? "inactive" : "active";
        } else if (resource === "messages") {
            data.status = raw === "read" || raw === "replied" ? raw : "new";
        } else if (resource === "complaints") {
            data.status = raw === "reviewed" || raw === "resolved" ? raw : "new";
        } else if (resource === "testimonials") {
            data.status = raw === "approved" || raw === "rejected" ? raw : "pending";
        }
    }
    return data;
}

function normalizeTeacherStatus(value: string) {
    const input = String(value || "").trim();
    if (!input) {
        return "active";
    }
    return /non|tidak|inactive|pensiun|purna/i.test(input) ? "inactive" : "active";
}

async function readGoogleSheetTeachers(sheetUrl: string) {
    const csvUrl = resolveGoogleSheetCsvUrl(sheetUrl);
    if (!csvUrl) {
        throw new Error("URL Google Sheets tidak valid.");
    }
    const response = await fetch(csvUrl);
    if (!response.ok) {
        if (response.status === 404) {
            throw new Error("Google Sheets tidak ditemukan. Pastikan URL/ID sheet benar.");
        }
        if (response.status === 403) {
            throw new Error("Google Sheets belum dapat diakses. Pastikan sheet sudah dibagikan publik atau dipublish sebagai CSV.");
        }
        throw new Error(`Gagal mengambil data Google Sheets (HTTP ${response.status}).`);
    }
    const rows = parseCsv(await response.text());
    if (rows.length < 2) {
        throw new Error("Google Sheets tidak memiliki data.");
    }
    const headers = rows[0].map((header) => String(header || "").trim());
    const records = rows.slice(1).map((row) => normalizeTeacherImportRow(headers, row)).filter((row): row is NonNullable<typeof row> => Boolean(row?.name));
    if (!records.length) {
        throw new Error("Data ditemukan, tetapi tidak ada baris yang cocok dengan header template. Gunakan Template Google Sheets yang disediakan.");
    }
    return records.map((row) => ({
        ...row,
        status: normalizeTeacherStatus(row.status)
    }));
}

function teacherImportTemplateCsv() {
    const rows = [
        ["Nama", "Jabatan", "Mapel", "Bidang Keahlian", "Status", "Photo URL"],
        ["Dermawan Triwahyono, S.T., M.M.", "Kepala Sekolah", "Manajemen Sekolah", "Kepemimpinan Pendidikan", "active", "https://example.com/kepala-sekolah.jpg"],
        ["Sri Wahyuni, S.Pd.", "Wakil Kepala Sekolah", "Kesiswaan", "Manajemen Kesiswaan", "active", "https://example.com/waka-kesiswaan.jpg"],
        ["Ahmad Fauzi, S.Kom.", "Ketua Konsentrasi Keahlian", "Rekayasa Perangkat Lunak", "Rekayasa Perangkat Lunak", "active", "https://example.com/kaprodi-rpl.jpg"],
        ["Siti Aminah, S.Pd.", "Guru", "Matematika", "Matematika", "active", "https://example.com/guru-matematika.jpg"]
    ];
    return `${rows.map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\n")}\n`;
}

async function requireAdmin(c: any, next: any) {
    const user = await currentUser(c);
    if (!user) {
        return c.json(fail("Sesi admin tidak valid.", 401), 401);
    }
    if (user.role !== "admin") {
        return c.json(fail("Akses admin diperlukan.", 403), 403);
    }
    c.set("user", user);
    await next();
}

async function currentUser(c: any) {
    const header = c.req.header("authorization") ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : getCookie(c, "session");
    const userId = verifyToken(token);
    if (!userId) {
        return null;
    }
    return await db.select({
        id: users.id,
        name: users.name,
        username: users.username,
        email: users.email,
        role: users.role,
        editorGroup: users.editorGroup,
        majorId: users.majorId,
        address: users.address,
        districtId: users.districtId,
        districtName: users.districtName,
        villageId: users.villageId,
        villageName: users.villageName,
        whatsapp: users.whatsapp,
        profileCompleted: users.profileCompleted
    }).from(users).where(eq(users.id, userId)).get();
}

function normalizeEditorPermissions(value: unknown) {
    const raw = Array.isArray(value)
        ? value
        : typeof value === "string"
            ? (() => {
                try {
                    return JSON.parse(value);
                } catch {
                    return [];
                }
            })()
            : [];
    const allowed = new Set(editorFeatureKeys);
    return Array.isArray(raw) ? raw.map(String).filter((key) => allowed.has(key as never)) : [];
}

function normalizeRole(value: unknown) {
    if (String(value || "").trim() === "user") {
        return "user";
    }
    return String(value || "").trim() === "editor" ? "editor" : "admin";
}

function normalizeEditorGroup(value: unknown) {
    const key = String(value || "").trim();
    return editorGroupKeys.includes(key) ? key : "";
}

function normalizeMajorId(value: unknown) {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
}

function normalizeEditorGroupPermissions(value: unknown) {
    const raw = typeof value === "string"
        ? (() => {
            try {
                return JSON.parse(value);
            } catch {
                return null;
            }
        })()
        : value;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return {} as Record<string, string[]>;
    }
    const result: Record<string, string[]> = {};
    for (const key of editorGroupKeys) {
        if (Object.prototype.hasOwnProperty.call(raw, key)) {
            result[key] = normalizeEditorPermissions((raw as Record<string, unknown>)[key]);
        }
    }
    return result;
}

async function requireLoggedIn(c: any, next: any) {
    const user = await currentUser(c);
    if (!user) {
        return c.json(fail("Sesi login tidak valid.", 401), 401);
    }
    c.set("user", user);
    await next();
}

async function getEditorPermissions() {
    const settings = await db.select().from(schoolSettings).get();
    return normalizeEditorPermissions((settings as any)?.editorPermissions);
}

async function getEditorGroupPermissions() {
    const settings = await db.select().from(schoolSettings).get();
    return normalizeEditorGroupPermissions((settings as any)?.editorGroupPermissions);
}

// Izin efektif seorang editor: set kelompoknya bila kelompok valid dan punya
// entri di peta izin kelompok; selain itu fallback ke izin global lama.
async function getEditorPermissionsForUser(user: any) {
    if (user?.role === "editor") {
        const group = normalizeEditorGroup((user as any).editorGroup);
        if (group) {
            const groupPermissions = await getEditorGroupPermissions();
            if (Object.prototype.hasOwnProperty.call(groupPermissions, group)) {
                return groupPermissions[group];
            }
        }
    }
    return getEditorPermissions();
}

async function requireAuthenticated(c: any, next: any) {
    const user = await currentUser(c);
    if (!user) {
        return c.json(fail("Sesi admin tidak valid.", 401), 401);
    }
    if (user.role !== "admin" && user.role !== "editor") {
        return c.json(fail("Akses admin/editor diperlukan.", 403), 403);
    }
    c.set("user", user);
    c.set("editorPermissions", user.role === "admin" ? [...editorFeatureKeys] : await getEditorPermissionsForUser(user));
    await next();
}

function requireFeature(feature: string) {
    return async (c: any, next: any) => {
        const user = await currentUser(c);
        if (!user) {
            return c.json(fail("Sesi admin tidak valid.", 401), 401);
        }
        if (user.role === "admin") {
            c.set("user", user);
            await next();
            return;
        }
        const permissions = await getEditorPermissionsForUser(user);
        if (user.role !== "editor" || !permissions.includes(feature)) {
            return c.json(fail("Akses editor tidak diizinkan untuk fitur ini.", 403), 403);
        }
        c.set("user", user);
        c.set("editorPermissions", permissions);
        await next();
    };
}

function crud(app: Hono, path: string, table: AnyTable, resource: keyof typeof tableFields, adminOnly = true) {
    const guard = adminOnly ? requireFeature(String(resource)) : async (_c: any, next: any) => next();

    // Editor kelompok konsentrasi yang terikat satu jurusan (majorId > 0):
    // ia hanya boleh melihat dan menyunting jurusannya sendiri.
    async function scopedMajorId(c: any): Promise<number | null> {
        if (resource !== "majors") {
            return null;
        }
        const user = await currentUser(c);
        if (!user || user.role !== "editor") {
            return null;
        }
        if (normalizeEditorGroup((user as any).editorGroup) !== "konsentrasi") {
            return null;
        }
        const majorId = normalizeMajorId((user as any).majorId);
        return majorId > 0 ? majorId : null;
    }

    // Jaga-jaga data lama/rusak: editor Guru Penulis yang emailnya di luar
    // domain belajar.id tidak boleh menulis artikel, walau lolos kelola user.
    async function penulisDomainBlocked(c: any): Promise<boolean> {
        if (resource !== "articles") {
            return false;
        }
        const user = await currentUser(c);
        if (!user || user.role !== "editor") {
            return false;
        }
        if (normalizeEditorGroup((user as any).editorGroup) !== "penulis") {
            return false;
        }
        return !isPenulisEmailAllowed((user as any).email);
    }

    // Aturan tulis yang ditegakkan server: editor hanya menyimpan draft pada
    // resource berstatus, dan artikel mencatat penulis/pengubah terakhir.
    async function applyEditorWriteRules(c: any, data: Record<string, unknown>, isCreate: boolean) {
        const user = await currentUser(c);
        if (!user) {
            return;
        }
        if (user.role === "editor" && editorDraftOnlyResources.has(String(resource))) {
            data.status = "draft";
        }
        if (resource === "articles") {
            data.updatedBy = user.name;
            if (isCreate && !String(data.authorName || "").trim()) {
                data.authorName = user.name;
            }
            // Rubrik Serambi Guru: penulis selalu serambi (server yang menentukan,
            // bukan formulir); editor kelompok lain tidak berhak menetapkan rubrik —
            // buat baru mengikuti bawaan 'berita', ubahan mempertahankan nilai lama.
            // Admin lolos apa adanya (sudah divalidasi normalizeBody).
            if (user.role === "editor") {
                if (normalizeEditorGroup((user as any).editorGroup) === "penulis") {
                    data.rubric = "serambi";
                } else {
                    delete data.rubric;
                }
            }
            // Jurusan terkait (Berita Jurusan), meniru pola rubrik: ketua
            // konsentrasi yang terikat satu jurusan (majorId > 0) selalu menandai
            // artikelnya dengan jurusannya sendiri — nilai kiriman diabaikan.
            // Editor lain tidak berhak menetapkan jurusan: buat baru tanpa jurusan
            // (null), ubahan mempertahankan nilai yang tersimpan.
            if (user.role === "editor") {
                const ownMajorId = normalizeEditorGroup((user as any).editorGroup) === "konsentrasi"
                    ? normalizeMajorId((user as any).majorId)
                    : 0;
                if (ownMajorId > 0) {
                    data.majorId = ownMajorId;
                } else {
                    delete data.majorId;
                }
            } else if (user.role === "admin" && "majorId" in data) {
                // Admin bebas memilih jurusan yang ada atau mengosongkannya. Id
                // jurusan yang tidak dikenal dianggap "tanpa jurusan" (null),
                // mengikuti gaya normalisasi longgar normalizeMajorId.
                const requestedMajorId = normalizeMajorId(data.majorId);
                if (requestedMajorId > 0) {
                    const major = await db.select({id: majors.id}).from(majors).where(eq(majors.id, requestedMajorId)).get();
                    data.majorId = major ? requestedMajorId : null;
                } else {
                    data.majorId = null;
                }
            }
        }
    }

    app.get(path, async (c) => {
        const scoped = await scopedMajorId(c);
        const rows = scoped
            ? await db.select().from(table).where(eq((table as any).id, scoped)).orderBy(desc((table as any).id))
            : await db.select().from(table).orderBy(desc((table as any).id));
        return c.json(ok(rows));
    });

    app.get(`${path}/:id`, async (c) => {
        const scoped = await scopedMajorId(c);
        if (scoped && Number(c.req.param("id")) !== scoped) {
            return c.json(fail("Akses editor tidak diizinkan untuk jurusan ini.", 403), 403);
        }
        const row = await db.select().from(table).where(eq((table as any).id, Number(c.req.param("id")))).get();
        if (!row) {
            return c.json(fail("Data tidak ditemukan.", 404), 404);
        }
        return c.json(ok(row));
    });

    app.post(path, guard, async (c) => {
        const scoped = await scopedMajorId(c);
        if (scoped) {
            return c.json(fail("Editor konsentrasi tidak dapat membuat jurusan baru.", 403), 403);
        }
        if (await penulisDomainBlocked(c)) {
            return c.json(fail(penulisDomainMessage, 403), 403);
        }
        const body = await c.req.json<Record<string, unknown>>();
        const data = normalizeBody(resource, body);
        await applyEditorWriteRules(c, data, true);
        const row = ((await db.insert(table).values(data as never).returning()) as unknown as any[])[0];
        return c.json(ok(row), 201);
    });

    app.put(`${path}/:id`, guard, async (c) => {
        const scoped = await scopedMajorId(c);
        if (scoped && Number(c.req.param("id")) !== scoped) {
            return c.json(fail("Akses editor tidak diizinkan untuk jurusan ini.", 403), 403);
        }
        if (await penulisDomainBlocked(c)) {
            return c.json(fail(penulisDomainMessage, 403), 403);
        }
        const body = await c.req.json<Record<string, unknown>>();
        const data = normalizeBody(resource, body);
        await applyEditorWriteRules(c, data, false);
        const row = ((await db.update(table).set(data as never).where(eq((table as any).id, Number(c.req.param("id")))).returning()) as unknown as any[])[0];
        if (!row) {
            return c.json(fail("Data tidak ditemukan.", 404), 404);
        }
        return c.json(ok(row));
    });

    app.delete(`${path}/:id`, guard, async (c) => {
        const scoped = await scopedMajorId(c);
        if (scoped) {
            return c.json(fail("Editor konsentrasi tidak dapat menghapus jurusan.", 403), 403);
        }
        if (resource === "articles") {
            const user = await currentUser(c);
            if (user?.role === "editor") {
                const article = await db.select({authorName: articles.authorName}).from(articles).where(eq(articles.id, Number(c.req.param("id")))).get();
                if (!article) {
                    return c.json(fail("Data tidak ditemukan.", 404), 404);
                }
                if (!String(article.authorName || "").trim() || article.authorName !== user.name) {
                    return c.json(fail("Editor hanya dapat menghapus berita yang ditulis sendiri", 403), 403);
                }
            }
        }
        const deleted = ((await db.delete(table).where(eq((table as any).id, Number(c.req.param("id")))).returning({id: (table as any).id})) as unknown as Array<{
            id: number
        }>)[0];
        if (!deleted) {
            return c.json(fail("Data tidak ditemukan.", 404), 404);
        }
        return c.json(ok({deleted: true, id: deleted.id}));
    });
}

export function apiRoutes() {
    const app = new Hono();
    const isScheduledAgenda = sql`coalesce(nullif(lower(trim(${agendas.status})), ''), 'scheduled') = 'scheduled'`;
    const isScheduledStudentAgenda = sql`coalesce(nullif(lower(trim(${studentAgendas.status})), ''), 'scheduled') = 'scheduled'`;
    const isActiveAnnouncement = sql`coalesce(nullif(lower(trim(${announcements.status})), ''), 'active') = 'active'`;
    const isActiveStudentInfo = sql`coalesce(nullif(lower(trim(${studentInfos.status})), ''), 'active') = 'active'`;
    const isActiveStudentAnnouncement = sql`coalesce(nullif(lower(trim(${studentAnnouncements.status})), ''), 'active') = 'active'`;

    app.get("/health", (c) => c.json(ok({status: "ok", port: 2005})));

    app.post("/auth/login", (c) => {
        return c.json(fail("Login username/password sudah dinonaktifkan. Gunakan Google.", 410), 410);
    });

    app.get("/auth/google", async (c) => {
        if (!googleOauthConfigured()) {
            return c.json(fail("Google OAuth belum dikonfigurasi.", 400), 400);
        }
        const state = createOauthState();
        const context = c.req.query("context") === "admin" ? "admin" : "public";
        const next = safeRedirectPath(c.req.query("next"), "/");
        setCookie(c, "google_oauth_state", state, {httpOnly: true, sameSite: "Lax", path: "/", maxAge: 60 * 10});
        setCookie(c, "google_oauth_context", context, {httpOnly: true, sameSite: "Lax", path: "/", maxAge: 60 * 10});
        setCookie(c, "google_oauth_next", next, {httpOnly: true, sameSite: "Lax", path: "/", maxAge: 60 * 10});
        const url = new URL(googleAuthUrl);
        url.searchParams.set("client_id", GOOGLE_CLIENT_ID!);
        url.searchParams.set("redirect_uri", oauthRedirectUri(c));
        url.searchParams.set("response_type", "code");
        url.searchParams.set("scope", "openid email profile");
        url.searchParams.set("state", state);
        url.searchParams.set("prompt", "select_account");
        return c.redirect(url.toString(), 302);
    });

    app.get("/auth/google/callback", async (c) => {
        if (!googleOauthConfigured()) {
            return c.redirect("/admin/login?oauth=not_configured", 302);
        }
        const state = String(c.req.query("state") || "");
        const savedState = getCookie(c, "google_oauth_state") || "";
        const context = getCookie(c, "google_oauth_context") === "admin" ? "admin" : "public";
        const next = safeRedirectPath(getCookie(c, "google_oauth_next"), "/");
        const failureTarget = context === "admin" ? "/admin/login" : next;
        const failureRedirect = (code: string) => `${failureTarget}${failureTarget.includes("?") ? "&" : "?"}oauth=${code}`;
        setCookie(c, "google_oauth_state", "", {path: "/", maxAge: 0});
        setCookie(c, "google_oauth_context", "", {path: "/", maxAge: 0});
        setCookie(c, "google_oauth_next", "", {path: "/", maxAge: 0});
        if (!state || !savedState || state !== savedState) {
            return c.redirect(failureRedirect("invalid_state"), 302);
        }
        const code = String(c.req.query("code") || "");
        if (!code) {
            return c.redirect(failureRedirect("missing_code"), 302);
        }

        try {
            const tokenResponse = await fetch(googleTokenUrl, {
                method: "POST",
                headers: {"Content-Type": "application/x-www-form-urlencoded"},
                body: new URLSearchParams({
                    client_id: GOOGLE_CLIENT_ID!,
                    client_secret: GOOGLE_CLIENT_SECRET!,
                    code,
                    grant_type: "authorization_code",
                    redirect_uri: oauthRedirectUri(c)
                })
            });
            if (!tokenResponse.ok) {
                return c.redirect(failureRedirect("token_failed"), 302);
            }
            const tokenData = await tokenResponse.json() as { access_token?: string };
            if (!tokenData.access_token) {
                return c.redirect(failureRedirect("token_missing"), 302);
            }

            const userInfoResponse = await fetch(googleUserInfoUrl, {
                headers: {Authorization: `Bearer ${tokenData.access_token}`}
            });
            if (!userInfoResponse.ok) {
                return c.redirect(failureRedirect("userinfo_failed"), 302);
            }
            const profile = await userInfoResponse.json() as {
                email?: string;
                email_verified?: boolean;
                name?: string;
                sub?: string
            };
            if (profile.email_verified === false) {
                return c.redirect(failureRedirect("email_unverified"), 302);
            }
            const user = context === "admin"
                ? await adminUserForGoogleEmail(profile.email)
                : await userForPublicGoogleProfile(profile);
            if (!user) {
                return c.redirect(failureRedirect(context === "admin" ? "user_not_allowed" : "user_missing"), 302);
            }

            const token = createToken(user.id);
            setCookie(c, "session", token, {httpOnly: true, sameSite: "Lax", path: "/", maxAge: 60 * 60 * 8});
            const isStaff = user.role === "admin" || user.role === "editor";
            if (context === "admin" || isStaff) {
                return c.redirect("/admin", 302);
            }
            const target = next && next !== "/" ? next : "/siswa";
            return c.redirect(`${target}${target.includes("?") ? "&" : "?"}login=success`, 302);
        } catch {
            return c.redirect(failureRedirect("failed"), 302);
        }
    });

    app.post("/auth/logout", (c) => {
        setCookie(c, "session", "", {path: "/", maxAge: 0});
        return c.json(ok({logout: true}));
    });

    app.get("/auth/me", requireAuthenticated, (c) => c.json(ok({
        ...(c as any).get("user"),
        permissions: (c as any).get("editorPermissions") || []
    })));

    app.get("/auth/session", requireLoggedIn, (c) => c.json(ok(publicUserPayload((c as any).get("user")))));

    app.put("/auth/profile", requireLoggedIn, async (c) => {
        const user = (c as any).get("user");
        const body = await c.req.json<Record<string, unknown>>();
        const name = String(body.name || "").trim();
        const districtId = String(body.districtId || "").trim();
        const districtName = String(body.districtName || "").trim();
        const villageId = String(body.villageId || "").trim();
        const villageName = String(body.villageName || "").trim();
        const address = String(body.address || "").trim();
        const whatsapp = String(body.whatsapp || "").replace(/[^\d+]/g, "").replace(/^\+/, "");
        if (!name) {
            return c.json(fail("Nama wajib diisi."), 400);
        }
        if (!districtId || !districtName) {
            return c.json(fail("Kecamatan wajib dipilih."), 400);
        }
        if (!villageId || !villageName) {
            return c.json(fail("Desa/kelurahan wajib dipilih."), 400);
        }
        if (!address) {
            return c.json(fail("Alamat detail wajib diisi."), 400);
        }
        if (!whatsapp) {
            return c.json(fail("Nomor WA wajib diisi."), 400);
        }
        const [row] = await db.update(users).set({
            name,
            districtId,
            districtName,
            villageId,
            villageName,
            address,
            whatsapp: whatsapp.replace(/^0/, "62"),
            profileCompleted: true
        } as never).where(eq(users.id, user.id)).returning();
        return c.json(ok(publicUserPayload(row)));
    });

    app.get("/editor-permissions", requireAdmin, async (c) => c.json(ok({
        permissions: await getEditorPermissions(),
        groupPermissions: await getEditorGroupPermissions(),
        groups: editorGroups,
        features: editorFeatureKeys
    })));

    app.put("/editor-permissions", requireAdmin, async (c) => {
        const body = await c.req.json<Record<string, unknown>>();
        const current = await db.select().from(schoolSettings).get();
        const data: Record<string, unknown> = {};
        if ("permissions" in body) {
            data.editorPermissions = normalizeEditorPermissions(body.permissions);
        }
        if ("groupPermissions" in body) {
            data.editorGroupPermissions = normalizeEditorGroupPermissions(body.groupPermissions);
        }
        const [row] = current
            ? await db.update(schoolSettings).set(data as never).where(eq(schoolSettings.id, current.id)).returning()
            : await db.insert(schoolSettings).values({schoolName: "Website Sekolah", ...data} as never).returning();
        return c.json(ok({
            permissions: normalizeEditorPermissions((row as any).editorPermissions),
            groupPermissions: normalizeEditorGroupPermissions((row as any).editorGroupPermissions),
            groups: editorGroups,
            features: editorFeatureKeys
        }));
    });

    // Direktori minimal untuk dashboard editor: hanya nama + kelompok editor,
    // dipakai mencocokkan penulis artikel ke kelompoknya (blok "Draf Kelompok
    // Saya"). Sengaja tanpa email/username/data pribadi lain; /users tetap
    // khusus admin.
    app.get("/editor-directory", requireAuthenticated, async (c) => {
        const rows = await db.select({name: users.name, editorGroup: users.editorGroup}).from(users);
        return c.json(ok(rows.map((row) => ({name: row.name, editorGroup: normalizeEditorGroup(row.editorGroup)}))));
    });

    app.get("/users", requireAdmin, async (c) => {
        const rows = await db.select({
            id: users.id,
            name: users.name,
            username: users.username,
            email: users.email,
            role: users.role,
            editorGroup: users.editorGroup,
            majorId: users.majorId,
            address: users.address,
            districtId: users.districtId,
            districtName: users.districtName,
            villageId: users.villageId,
            villageName: users.villageName,
            whatsapp: users.whatsapp,
            profileCompleted: users.profileCompleted,
            lastLoginAt: users.lastLoginAt,
            createdAt: users.createdAt
        }).from(users).orderBy(desc(users.id));
        return c.json(ok(rows));
    });

    app.post("/users", requireAdmin, async (c) => {
        const body = await c.req.json<Record<string, unknown>>();
        const password = String(body.password || "");
        if (!password) {
            return c.json(fail("Password wajib diisi."), 400);
        }
        const role = normalizeRole(body.role);
        const editorGroup = normalizeEditorGroup(body.editorGroup);
        if (role === "editor" && editorGroup === "penulis" && !isPenulisEmailAllowed(body.email)) {
            return c.json(fail(penulisDomainMessage, 400), 400);
        }
        const [row] = await db.insert(users).values({
            name: String(body.name || ""),
            username: String(body.username || ""),
            email: String(body.email || ""),
            password: await hashPassword(password),
            role,
            editorGroup,
            majorId: normalizeMajorId(body.majorId)
        }).returning({
            id: users.id,
            name: users.name,
            username: users.username,
            email: users.email,
            role: users.role,
            editorGroup: users.editorGroup,
            majorId: users.majorId,
            address: users.address,
            districtId: users.districtId,
            districtName: users.districtName,
            villageId: users.villageId,
            villageName: users.villageName,
            whatsapp: users.whatsapp,
            profileCompleted: users.profileCompleted,
            lastLoginAt: users.lastLoginAt,
            createdAt: users.createdAt
        });
        return c.json(ok(row), 201);
    });

    app.put("/users/:id", requireAdmin, async (c) => {
        const body = await c.req.json<Record<string, unknown>>();
        const data: Record<string, unknown> = pick(body, ["name", "username", "email", "role", "editorGroup", "majorId"]);
        if ("role" in data) {
            data.role = normalizeRole(data.role);
        }
        if ("editorGroup" in data) {
            data.editorGroup = normalizeEditorGroup(data.editorGroup);
        }
        if ("majorId" in data) {
            data.majorId = normalizeMajorId(data.majorId);
        }
        if (body.password) {
            data.password = await hashPassword(String(body.password));
        }
        // Validasi domain penulis dinilai dari keadaan akhir user sesudah
        // perubahan ini: promosi ke penulis dan ganti email penulis sama-sama
        // tertahan; memindahkan user keluar dari penulis selalu boleh.
        const existing = await db.select().from(users).where(eq(users.id, Number(c.req.param("id")))).get();
        if (!existing) {
            return c.json(fail("User tidak ditemukan.", 404), 404);
        }
        const resultRole = "role" in data ? String(data.role) : String((existing as any).role || "");
        const resultGroup = "editorGroup" in data ? String(data.editorGroup) : normalizeEditorGroup((existing as any).editorGroup);
        const resultEmail = "email" in data ? data.email : (existing as any).email;
        if (resultRole === "editor" && resultGroup === "penulis" && !isPenulisEmailAllowed(resultEmail)) {
            return c.json(fail(penulisDomainMessage, 400), 400);
        }
        const [row] = await db.update(users).set(data as never).where(eq(users.id, Number(c.req.param("id")))).returning({
            id: users.id,
            name: users.name,
            username: users.username,
            email: users.email,
            role: users.role,
            editorGroup: users.editorGroup,
            majorId: users.majorId,
            address: users.address,
            districtId: users.districtId,
            districtName: users.districtName,
            villageId: users.villageId,
            villageName: users.villageName,
            whatsapp: users.whatsapp,
            profileCompleted: users.profileCompleted,
            lastLoginAt: users.lastLoginAt,
            createdAt: users.createdAt
        });
        if (!row) {
            return c.json(fail("User tidak ditemukan.", 404), 404);
        }
        return c.json(ok(row));
    });

    app.delete("/users/:id", requireAdmin, async (c) => {
        const currentUser = (c as any).get("user");
        const id = Number(c.req.param("id"));
        if (currentUser?.id === id) {
            return c.json(fail("User yang sedang login tidak bisa menghapus dirinya sendiri."), 400);
        }
        await db.delete(users).where(eq(users.id, id));
        return c.json(ok({deleted: true}));
    });

    app.get("/public/home", async (c) => {
        const [settings, profile] = await Promise.all([
            db.select().from(schoolSettings).get(),
            db.select().from(schoolProfile).get()
        ]);
        const payload = {
            settings,
            profile: publicProfile(profile),
            banners: await db.select().from(banners).where(eq(banners.isActive, true)).orderBy(asc(banners.sortOrder)),
            teachers: await db.select().from(teachers).where(eq(teachers.status, "active")).limit(999),
            majors: await db.select().from(majors).where(eq(majors.isFeatured, true)).limit(6),
            facilities: await db.select().from(facilities).where(eq(facilities.isFeatured, true)).limit(6),
            agendas: await db.select().from(agendas).where(isScheduledAgenda).orderBy(asc(agendas.startDate)),
            announcements: await db.select().from(announcements).where(and(isActiveAnnouncement, eq(announcements.isPriority, true))).orderBy(desc(announcements.publishedAt)).limit(5),
            galleries: await db.select().from(galleries).where(eq(galleries.showOnHome, true)).orderBy(desc(galleries.createdAt)).limit(6),
            testimonials: await db.select().from(testimonials).where(eq(testimonials.status, "approved")).orderBy(desc(testimonials.createdAt)).limit(6)
        };
        return c.json(ok(payload));
    });

    app.get("/public/profile", async (c) => c.json(ok({
        settings: await db.select().from(schoolSettings).get(),
        profile: publicProfile(await db.select().from(schoolProfile).get()),
        facilities: await db.select().from(facilities).orderBy(asc(facilities.name))
    })));

    app.get("/public/lumajang-districts", async (c) => {
        const rows = await fetchWilayah("districts/3508.json", lumajangDistrictFallback);
        return c.json(ok(rows));
    });

    app.get("/public/lumajang-villages/:districtId", async (c) => {
        const districtId = String(c.req.param("districtId") || "").trim();
        if (!/^3508\d{3}$/.test(districtId)) {
            return c.json(fail("Kode kecamatan Lumajang tidak valid.", 400), 400);
        }
        const rows = await fetchWilayah(`villages/${districtId}.json`, []);
        return c.json(ok(rows));
    });

    app.get("/public/agendas", async (c) => c.json(ok(
        await db.select().from(agendas).where(isScheduledAgenda).orderBy(asc(agendas.startDate))
    )));

    function registrationSchoolsList(agenda: any) {
        return String(agenda?.registrationSchools || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    }

    async function registrationAgenda(id: number) {
        const agenda = await db.select().from(agendas).where(and(eq(agendas.id, id), isScheduledAgenda)).get();
        if (!agenda || !agenda.registrationEnabled) {
            return null;
        }
        return agenda;
    }

    app.get("/public/agendas/:id/registrations", async (c) => {
        const agenda = await registrationAgenda(Number(c.req.param("id") || 0));
        if (!agenda) {
            return c.json(fail("Pendaftaran tidak tersedia untuk agenda ini.", 404), 404);
        }
        const rows = await db.select({
            id: agendaRegistrations.id,
            schoolName: agendaRegistrations.schoolName,
            participantName: agendaRegistrations.participantName,
            createdAt: agendaRegistrations.createdAt
        }).from(agendaRegistrations).where(eq(agendaRegistrations.agendaId, agenda.id))
            .orderBy(asc(agendaRegistrations.schoolName), asc(agendaRegistrations.participantName));
        return c.json(ok({
            agendaId: agenda.id,
            schools: registrationSchoolsList(agenda),
            totalParticipants: rows.length,
            totalSchools: new Set(rows.map((row) => row.schoolName)).size,
            items: rows
        }));
    });
    app.post("/public/agendas/:id/registrations", async (c) => {
        const agenda = await registrationAgenda(Number(c.req.param("id") || 0));
        if (!agenda) {
            return c.json(fail("Pendaftaran tidak tersedia untuk agenda ini.", 404), 404);
        }
        const body = await c.req.json().catch(() => ({})) as Record<string, unknown>;
        const schools = registrationSchoolsList(agenda);
        const schoolInput = String(body.schoolName || "").trim();
        const school = schools.find((name) => name.toLowerCase() === schoolInput.toLowerCase());
        if (!school) {
            return c.json(fail("Nama sekolah harus dipilih dari daftar yang tersedia.", 400), 400);
        }
        const participant = String(body.participantName || "").trim().replace(/\s+/g, " ");
        if (participant.length < 3 || participant.length > 80 || !/[A-Za-z]/.test(participant)) {
            return c.json(fail("Nama peserta tidak valid (3-80 karakter).", 400), 400);
        }
        const existing = await db.select().from(agendaRegistrations).where(eq(agendaRegistrations.agendaId, agenda.id));
        if (existing.some((row) => row.schoolName.toLowerCase() === school.toLowerCase() && row.participantName.toLowerCase() === participant.toLowerCase())) {
            return c.json(fail("Nama peserta ini sudah terdaftar dari sekolah tersebut.", 409), 409);
        }
        if (existing.filter((row) => row.schoolName === school).length >= 50) {
            return c.json(fail("Kuota pendaftaran dari sekolah ini sudah penuh.", 400), 400);
        }
        const row = ((await db.insert(agendaRegistrations).values({
            agendaId: agenda.id,
            schoolName: school,
            participantName: participant
        }).returning()) as unknown as any[])[0];
        return c.json(ok({id: row?.id, schoolName: school, participantName: participant}), 201);
    });

    // --- Ruang Workshop (menempel pada agenda) ---
    // Materi dikelola admin/editor berizin "agendas"; tugas peserta masuk
    // antrean moderasi (pending) dan hanya tampil di galeri publik setelah
    // disetujui. URL materi hanya dikirim ke pengunjung yang sudah login.
    async function workshopAgenda(id: number) {
        const agenda = await db.select().from(agendas).where(eq(agendas.id, id)).get();
        if (!agenda || !agenda.workshopEnabled) {
            return null;
        }
        return agenda;
    }

    function normalizeWorkshopStatus(value: unknown) {
        const raw = String(value || "").trim().toLowerCase();
        return raw === "approved" || raw === "rejected" || raw === "pending" ? raw : "";
    }

    app.get("/agendas/:agendaId/workshop-materials", requireFeature("agendas"), async (c) => {
        const agendaId = Number(c.req.param("agendaId") || 0);
        const agenda = await db.select().from(agendas).where(eq(agendas.id, agendaId)).get();
        if (!agenda) {
            return c.json(fail("Agenda tidak ditemukan.", 404), 404);
        }
        const rows = await db.select().from(workshopMaterials)
            .where(eq(workshopMaterials.agendaId, agendaId))
            .orderBy(asc(workshopMaterials.sortOrder), asc(workshopMaterials.id));
        return c.json(ok(rows));
    });

    app.post("/agendas/:agendaId/workshop-materials", requireFeature("agendas"), async (c) => {
        const agendaId = Number(c.req.param("agendaId") || 0);
        const agenda = await db.select().from(agendas).where(eq(agendas.id, agendaId)).get();
        if (!agenda) {
            return c.json(fail("Agenda tidak ditemukan.", 404), 404);
        }
        const body = await c.req.json().catch(() => ({})) as Record<string, unknown>;
        const title = String(body.title || "").trim();
        const url = String(body.url || "").trim();
        const kind = String(body.kind || "file").trim().toLowerCase();
        if (!title) {
            return c.json(fail("Judul materi wajib diisi."), 400);
        }
        if (kind !== "file" && kind !== "link") {
            return c.json(fail("Jenis materi tidak dikenal."), 400);
        }
        if (!url) {
            return c.json(fail("URL materi wajib diisi (unggah berkas atau tempel tautan)."), 400);
        }
        const sortOrder = Number(body.sortOrder);
        const user = (c as any).get("user");
        const [row] = await db.insert(workshopMaterials).values({
            agendaId,
            title,
            kind,
            url,
            description: String(body.description || "").trim(),
            sortOrder: Number.isFinite(sortOrder) ? Math.floor(sortOrder) : 0,
            createdBy: String(user?.name || "")
        }).returning();
        return c.json(ok(row), 201);
    });

    app.put("/workshop-materials/:id", requireFeature("agendas"), async (c) => {
        const body = await c.req.json().catch(() => ({})) as Record<string, unknown>;
        const data: Record<string, unknown> = {};
        if ("title" in body) {
            data.title = String(body.title || "").trim();
        }
        if ("kind" in body) {
            const kind = String(body.kind || "").trim().toLowerCase();
            if (kind !== "file" && kind !== "link") {
                return c.json(fail("Jenis materi tidak dikenal."), 400);
            }
            data.kind = kind;
        }
        if ("url" in body) {
            data.url = String(body.url || "").trim();
        }
        if ("description" in body) {
            data.description = String(body.description || "").trim();
        }
        if ("sortOrder" in body) {
            const sortOrder = Number(body.sortOrder);
            data.sortOrder = Number.isFinite(sortOrder) ? Math.floor(sortOrder) : 0;
        }
        if ("title" in data && !String(data.title)) {
            return c.json(fail("Judul materi wajib diisi."), 400);
        }
        if ("url" in data && !String(data.url)) {
            return c.json(fail("URL materi wajib diisi (unggah berkas atau tempel tautan)."), 400);
        }
        const [row] = await db.update(workshopMaterials).set(data as never)
            .where(eq(workshopMaterials.id, Number(c.req.param("id") || 0))).returning();
        if (!row) {
            return c.json(fail("Materi tidak ditemukan.", 404), 404);
        }
        return c.json(ok(row));
    });

    app.delete("/workshop-materials/:id", requireFeature("agendas"), async (c) => {
        const deleted = ((await db.delete(workshopMaterials)
            .where(eq(workshopMaterials.id, Number(c.req.param("id") || 0)))
            .returning({id: workshopMaterials.id})) as unknown as Array<{ id: number }>)[0];
        if (!deleted) {
            return c.json(fail("Materi tidak ditemukan.", 404), 404);
        }
        return c.json(ok({deleted: true, id: deleted.id}));
    });

    app.get("/agendas/:agendaId/workshop-submissions", requireFeature("agendas"), async (c) => {
        const agendaId = Number(c.req.param("agendaId") || 0);
        const agenda = await db.select().from(agendas).where(eq(agendas.id, agendaId)).get();
        if (!agenda) {
            return c.json(fail("Agenda tidak ditemukan.", 404), 404);
        }
        const status = normalizeWorkshopStatus(c.req.query("status"));
        const rows = await db.select().from(workshopSubmissions)
            .where(status
                ? and(eq(workshopSubmissions.agendaId, agendaId), eq(workshopSubmissions.status, status))
                : eq(workshopSubmissions.agendaId, agendaId))
            .orderBy(asc(workshopSubmissions.id));
        return c.json(ok(rows));
    });

    app.put("/workshop-submissions/:id/status", requireFeature("agendas"), async (c) => {
        const body = await c.req.json().catch(() => ({})) as Record<string, unknown>;
        const status = normalizeWorkshopStatus(body.status);
        if (!status) {
            return c.json(fail("Status tugas tidak dikenal."), 400);
        }
        const [row] = await db.update(workshopSubmissions)
            .set({status, updatedAt: new Date().toISOString()} as never)
            .where(eq(workshopSubmissions.id, Number(c.req.param("id") || 0))).returning();
        if (!row) {
            return c.json(fail("Tugas tidak ditemukan.", 404), 404);
        }
        return c.json(ok(row));
    });

    app.delete("/workshop-submissions/:id", requireFeature("agendas"), async (c) => {
        const deleted = ((await db.delete(workshopSubmissions)
            .where(eq(workshopSubmissions.id, Number(c.req.param("id") || 0)))
            .returning({id: workshopSubmissions.id})) as unknown as Array<{ id: number }>)[0];
        if (!deleted) {
            return c.json(fail("Tugas tidak ditemukan.", 404), 404);
        }
        return c.json(ok({deleted: true, id: deleted.id}));
    });

    app.get("/public/agendas/:id/workshop", async (c) => {
        const agenda = await workshopAgenda(Number(c.req.param("id") || 0));
        if (!agenda) {
            return c.json(fail("Ruang Workshop tidak tersedia untuk agenda ini.", 404), 404);
        }
        const viewer = await currentUser(c);
        const materials = await db.select().from(workshopMaterials)
            .where(eq(workshopMaterials.agendaId, agenda.id))
            .orderBy(asc(workshopMaterials.sortOrder), asc(workshopMaterials.id));
        const gallery = await db.select().from(workshopSubmissions)
            .where(and(eq(workshopSubmissions.agendaId, agenda.id), eq(workshopSubmissions.status, "approved")))
            .orderBy(desc(workshopSubmissions.id));
        return c.json(ok({
            agenda: {
                id: agenda.id,
                title: agenda.title,
                startDate: agenda.startDate,
                endDate: agenda.endDate,
                location: agenda.location
            },
            schools: registrationSchoolsList(agenda),
            authenticated: Boolean(viewer),
            materials: materials.map((row) => ({
                id: row.id,
                title: row.title,
                kind: row.kind,
                description: row.description,
                sortOrder: row.sortOrder,
                ...(viewer ? {url: row.url} : {})
            })),
            gallery: gallery.map((row) => ({
                id: row.id,
                title: row.title,
                description: row.description,
                userName: row.userName,
                schoolName: row.schoolName,
                url: row.fileUrl || row.linkUrl,
                isFile: Boolean(row.fileUrl),
                createdAt: row.createdAt
            }))
        }));
    });

    app.post("/public/agendas/:id/workshop/submissions", requireLoggedIn, async (c) => {
        const agenda = await workshopAgenda(Number(c.req.param("id") || 0));
        if (!agenda) {
            return c.json(fail("Ruang Workshop tidak tersedia untuk agenda ini.", 404), 404);
        }
        const user = (c as any).get("user");
        const contentType = String(c.req.header("content-type") || "");
        let body: Record<string, unknown> = {};
        let fileUrl = "";
        if (contentType.includes("multipart/form-data") || contentType.includes("application/x-www-form-urlencoded")) {
            const form = await c.req.parseBody();
            body = form as Record<string, unknown>;
            const input = form.file;
            if (input instanceof File && input.size > 0) {
                const stored = await storeUploadedFile(input, "workshop-submissions");
                fileUrl = stored.url;
            }
        } else {
            body = await c.req.json().catch(() => ({})) as Record<string, unknown>;
        }
        const title = String(body.title || "").trim();
        if (!title) {
            return c.json(fail("Judul karya wajib diisi."), 400);
        }
        if (title.length > 200) {
            return c.json(fail("Judul karya terlalu panjang (maksimal 200 karakter).", 400), 400);
        }
        const description = String(body.description || "").trim().slice(0, 1000);
        if (!fileUrl) {
            fileUrl = String(body.fileUrl || "").trim();
        }
        const linkUrl = String(body.linkUrl || "").trim();
        if (fileUrl && linkUrl) {
            return c.json(fail("Isi salah satu saja: berkas atau tautan karya."), 400);
        }
        if (!fileUrl && !linkUrl) {
            return c.json(fail("Karya wajib dilampirkan: unggah berkas atau tempel tautan."), 400);
        }
        if (linkUrl) {
            let parsed: URL | null = null;
            try {
                parsed = new URL(linkUrl);
            } catch {
                parsed = null;
            }
            if (!parsed || (parsed.protocol !== "http:" && parsed.protocol !== "https:")) {
                return c.json(fail("Tautan karya harus berupa URL http/https yang valid."), 400);
            }
        }
        const schools = registrationSchoolsList(agenda);
        let schoolName = String(body.schoolName || "").trim().replace(/\s+/g, " ");
        if (schools.length) {
            const canonical = schools.find((name) => name.toLowerCase() === schoolName.toLowerCase());
            if (!canonical) {
                return c.json(fail("Nama sekolah harus dipilih dari daftar yang tersedia."), 400);
            }
            schoolName = canonical;
        } else if (!schoolName) {
            schoolName = "SMK Negeri Pasirian";
        }
        const userName = String(user.name || user.username || String(user.email || "").split("@")[0] || "Pengguna").trim().slice(0, 120);
        const [row] = await db.insert(workshopSubmissions).values({
            agendaId: agenda.id,
            userId: Number(user.id),
            userName,
            schoolName,
            title,
            description,
            fileUrl,
            linkUrl,
            status: "pending"
        }).returning();
        return c.json(ok(row), 201);
    });

    app.get("/public/agendas/:id/workshop/submissions/mine", requireLoggedIn, async (c) => {
        const agenda = await workshopAgenda(Number(c.req.param("id") || 0));
        if (!agenda) {
            return c.json(fail("Ruang Workshop tidak tersedia untuk agenda ini.", 404), 404);
        }
        const user = (c as any).get("user");
        const rows = await db.select().from(workshopSubmissions)
            .where(and(eq(workshopSubmissions.agendaId, agenda.id), eq(workshopSubmissions.userId, Number(user.id))))
            .orderBy(desc(workshopSubmissions.id));
        return c.json(ok(rows));
    });

    app.delete("/public/agendas/:id/workshop/submissions/:submissionId", requireLoggedIn, async (c) => {
        const agenda = await workshopAgenda(Number(c.req.param("id") || 0));
        if (!agenda) {
            return c.json(fail("Ruang Workshop tidak tersedia untuk agenda ini.", 404), 404);
        }
        const user = (c as any).get("user");
        const submissionId = Number(c.req.param("submissionId") || 0);
        const row = await db.select().from(workshopSubmissions).where(eq(workshopSubmissions.id, submissionId)).get();
        if (!row || row.agendaId !== agenda.id) {
            return c.json(fail("Tugas tidak ditemukan.", 404), 404);
        }
        if (row.userId !== Number(user.id)) {
            return c.json(fail("Tugas ini bukan milik Anda.", 403), 403);
        }
        if (row.status !== "pending") {
            return c.json(fail("Tugas yang sudah dimoderasi tidak dapat dihapus peserta.", 403), 403);
        }
        await db.delete(workshopSubmissions).where(eq(workshopSubmissions.id, submissionId));
        return c.json(ok({deleted: true, id: submissionId}));
    });

    app.get("/public/student-infos", async (c) => c.json(ok(
        await db.select().from(studentInfos).where(isActiveStudentInfo).orderBy(desc(studentInfos.publishedAt))
    )));

    app.get("/public/student-services", async (c) => c.json(ok(
        await db.select().from(studentServices).where(eq(studentServices.isActive, true)).orderBy(asc(studentServices.sortOrder))
    )));

    app.get("/public/student-announcements", async (c) => c.json(ok(
        await db.select().from(studentAnnouncements).where(isActiveStudentAnnouncement).orderBy(desc(studentAnnouncements.publishedAt))
    )));

    app.get("/public/student-agendas", async (c) => c.json(ok(
        await db.select().from(studentAgendas).where(isScheduledStudentAgenda).orderBy(asc(studentAgendas.startDate))
    )));

    const isPublishedArticle = sql`coalesce(nullif(lower(trim(${articles.status})), ''), 'draft') = 'published'`;
    const isSerambiArticle = sql`coalesce(nullif(lower(trim(${articles.rubric})), ''), 'berita') = 'serambi'`;
    // Daftar publik Berita hanya memuat berita resmi; tulisan Serambi Guru
    // punya pintunya sendiri di /public/serambi dan tidak dicampur ke beranda.
    app.get("/public/articles", async (c) => c.json(ok(
        await db.select().from(articles).where(and(isPublishedArticle, sql`not(${isSerambiArticle})`)).orderBy(desc(articles.publishedAt)).limit(50)
    )));
    app.get("/public/serambi", async (c) => c.json(ok(
        await db.select().from(articles).where(and(isPublishedArticle, isSerambiArticle))
            .orderBy(sql`coalesce(nullif(trim(${articles.publishedAt}), ''), ${articles.createdAt}) desc`).limit(50)
    )));
    // Berita Jurusan: maksimal 3 berita resmi terbit terbaru yang ditandai
    // jurusan ini, untuk blok "Berita & Kegiatan Jurusan" di halaman jurusan.
    // Tulisan Serambi tidak pernah tampil di sini walau admin menandainya,
    // dan draf tidak pernah tampil.
    app.get("/public/majors/:id/news", async (c) => {
        const majorId = Number(c.req.param("id"));
        if (!Number.isFinite(majorId) || majorId <= 0) {
            return c.json(ok([]));
        }
        const rows = await db.select().from(articles)
            .where(and(isPublishedArticle, sql`not(${isSerambiArticle})`, eq(articles.majorId, majorId)))
            .orderBy(sql`coalesce(nullif(trim(${articles.publishedAt}), ''), ${articles.createdAt}) desc`)
            .limit(3);
        return c.json(ok(rows));
    });
    app.get("/public/articles/:slug", async (c) => {
        const row = await db.select().from(articles).where(and(eq(articles.slug, String(c.req.param("slug") || "")), isPublishedArticle)).get();
        if (!row) {
            return c.json(fail("Artikel tidak ditemukan.", 404), 404);
        }
        return c.json(ok(row));
    });

    const REACTION_KINDS = ["suka", "bangga", "hebat"];

    function reactionVisitorHash(value: unknown) {
        const raw = String(value || "").trim();
        if (!/^[A-Za-z0-9-]{16,80}$/.test(raw)) {
            return "";
        }
        return sign(`visitor:${raw}`);
    }

    async function reactionSummary(articleId: number, visitorHash: string) {
        const rows = await db.select({kind: articleReactions.kind, total: sql<number>`count(*)`})
            .from(articleReactions).where(eq(articleReactions.articleId, articleId)).groupBy(articleReactions.kind);
        const counts: Record<string, number> = {suka: 0, bangga: 0, hebat: 0};
        for (const row of rows) if (row.kind in counts) {
            counts[row.kind] = Number(row.total) || 0;
        }
        let mine: string | null = null;
        if (visitorHash) {
            const own = await db.select().from(articleReactions)
                .where(and(eq(articleReactions.articleId, articleId), eq(articleReactions.visitorHash, visitorHash))).get();
            mine = own?.kind || null;
        }
        return {counts, mine, total: counts.suka + counts.bangga + counts.hebat};
    }

    async function publishedArticleBySlug(slug: string) {
        return db.select().from(articles).where(and(eq(articles.slug, slug), isPublishedArticle)).get();
    }

    app.get("/public/articles/:slug/reactions", async (c) => {
        const article = await publishedArticleBySlug(String(c.req.param("slug") || ""));
        if (!article) {
            return c.json(fail("Artikel tidak ditemukan.", 404), 404);
        }
        return c.json(ok(await reactionSummary(article.id, reactionVisitorHash(c.req.query("visitor")))));
    });
    app.post("/public/articles/:slug/reactions", async (c) => {
        const article = await publishedArticleBySlug(String(c.req.param("slug") || ""));
        if (!article) {
            return c.json(fail("Artikel tidak ditemukan.", 404), 404);
        }
        const body = await c.req.json().catch(() => ({})) as Record<string, unknown>;
        const kind = String(body.kind || "");
        if (!REACTION_KINDS.includes(kind)) {
            return c.json(fail("Jenis reaksi tidak dikenal.", 400), 400);
        }
        const visitorHash = reactionVisitorHash(body.visitor);
        if (!visitorHash) {
            return c.json(fail("Identitas pengunjung tidak valid.", 400), 400);
        }
        const existing = await db.select().from(articleReactions)
            .where(and(eq(articleReactions.articleId, article.id), eq(articleReactions.visitorHash, visitorHash))).get();
        if (existing && existing.kind === kind) {
            await db.delete(articleReactions).where(eq(articleReactions.id, existing.id));
        } else if (existing) {
            await db.update(articleReactions).set({kind}).where(eq(articleReactions.id, existing.id));
        } else {
            await db.insert(articleReactions).values({articleId: article.id, kind, visitorHash});
        }
        return c.json(ok(await reactionSummary(article.id, visitorHash)));
    });

    app.get("/public/articles/:slug/comments", async (c) => {
        const article = await publishedArticleBySlug(String(c.req.param("slug") || ""));
        if (!article) {
            return c.json(fail("Artikel tidak ditemukan.", 404), 404);
        }
        const rows = await db.select({
            id: articleComments.id,
            name: articleComments.name,
            body: articleComments.body,
            createdAt: articleComments.createdAt
        }).from(articleComments)
            .where(and(eq(articleComments.articleId, article.id), eq(articleComments.status, "approved")))
            .orderBy(asc(articleComments.id));
        return c.json(ok(rows));
    });
    app.post("/public/articles/:slug/comments", requireLoggedIn, async (c) => {
        const article = await publishedArticleBySlug(String(c.req.param("slug") || ""));
        if (!article) {
            return c.json(fail("Artikel tidak ditemukan.", 404), 404);
        }
        const user = (c as any).get("user");
        const body = await c.req.json().catch(() => ({})) as Record<string, unknown>;
        const text = String(body.body || "").trim();
        if (text.length < 2) {
            return c.json(fail("Komentar terlalu pendek.", 400), 400);
        }
        if (text.length > 1000) {
            return c.json(fail("Komentar terlalu panjang (maksimal 1000 karakter).", 400), 400);
        }
        const recent = await db.select({total: sql<number>`count(*)`}).from(articleComments)
            .where(and(eq(articleComments.userId, Number(user.id)), sql`${articleComments.createdAt}
            >= datetime('now', '-10 minutes')`)).get();
        if (Number(recent?.total || 0) >= 5) {
            return c.json(fail("Terlalu banyak komentar dalam waktu singkat. Coba lagi nanti.", 429), 429);
        }
        const name = String(user.name || user.username || String(user.email || "").split("@")[0] || "Pengguna").trim().slice(0, 120);
        const row = ((await db.insert(articleComments).values({
            articleId: article.id,
            userId: Number(user.id),
            name,
            body: text,
            status: "pending"
        }).returning()) as unknown as any[])[0];
        return c.json(ok({id: row?.id, status: "pending"}), 201);
    });
    const wpCache = new Map<string, { ts: number; data: any[] }>();
    const wpInflight = new Map<string, Promise<any[]>>();
    const WP_CACHE_TTL = 5 * 60 * 1000; // 5 menit

    app.get("/public/wordpress", async (c) => {
        const settings = await db.select().from(schoolSettings).get();
        const wpUrl = String(settings?.wordpressUrl || defaultWordpressUrl).trim();
        const cached = wpCache.get(wpUrl);
        const now = Date.now();

        // 1. Jika cache masih segar (< 5 menit), langsung kembalikan
        if (cached && now - cached.ts < WP_CACHE_TTL) {
            c.header("X-Cache", "HIT");
            return c.json(ok(cached.data));
        }

        const fetchFromWordpress = async (): Promise<any[]> => {
            let posts: any[] = [];
            for (const candidate of wordpressCandidates(wpUrl)) {
                const controller = new AbortController();
                const timeout = setTimeout(() => controller.abort(), 7000);
                try {
                    const response = await fetch(`${candidate}/wp-json/wp/v2/posts?_embed=1&per_page=12&orderby=date&order=desc`, {
                        signal: controller.signal,
                        headers: {
                            Accept: "application/json",
                            "User-Agent": `websmakenpas/1.0 (+${WEB_URL})`
                        }
                    });
                    if (!response.ok) {
                        continue;
                    }
                    const contentType = String(response.headers.get("content-type") || "");
                    if (!contentType.includes("application/json")) {
                        continue;
                    }
                    const payload = await response.json();
                    posts = Array.isArray(payload) ? payload : [];
                    if (posts.length) {
                        break;
                    }
                } catch (e) {
                    console.error("Gagal mengambil data WordPress dari", candidate, e);
                    // lanjut ke kandidat URL berikutnya
                } finally {
                    clearTimeout(timeout);
                }
            }

            const mapped = posts.map((post: any) => ({
                title: stripHtml(post.title?.rendered),
                excerpt: stripHtml(String(post.excerpt?.rendered || "").replace(/\[(&hellip;|&#8230;)]/g, "...").replace(/&hellip;|&#8230;/g, "...")),
                date: post.date,
                link: post.link,
                image: post._embedded?.["wp:featuredmedia"]?.[0]?.source_url ?? ""
            }));

            // Simpan ke cache hanya jika berhasil mendapatkan data
            if (mapped.length > 0) {
                wpCache.set(wpUrl, { ts: Date.now(), data: mapped });
            }
            return mapped;
        };

        try {
            // 2. Deduplikasi request bersamaan (mencegah cache stampede)
            let pending = wpInflight.get(wpUrl);
            if (!pending) {
                pending = fetchFromWordpress().finally(() => wpInflight.delete(wpUrl));
                wpInflight.set(wpUrl, pending);
            }

            const data = await pending;

            // 3. Fallback ke stale cache jika fetch baru gagal/kosong
            if (!data.length && cached?.data.length) {
                c.header("X-Cache", "STALE");
                return c.json(ok(cached.data));
            }

            c.header("X-Cache", "MISS");
            return c.json(ok(data));
        } catch {
            if (cached?.data.length) {
                c.header("X-Cache", "STALE");
                return c.json(ok(cached.data));
            }
            return c.json(ok([]));
        }
    });

    app.get("/public/nav-updates", async (c) => {
        const latest = (query: string) => String((sqlite.prepare(query).get() as {
            value?: string
        } | undefined)?.value || "");
        let berita = "";
        try {
            const settings = await db.select().from(schoolSettings).get();
            for (const candidate of wordpressCandidates(settings?.wordpressUrl || defaultWordpressUrl)) {
                const controller = new AbortController();
                const timeout = setTimeout(() => controller.abort(), 4500);
                try {
                    const response = await fetch(`${candidate}/wp-json/wp/v2/posts?per_page=1&orderby=date&order=desc`, {
                        signal: controller.signal,
                        headers: {
                            Accept: "application/json",
                            "User-Agent": `websmakenpas/1.0 (+${WEB_URL})`
                        }
                    });
                    if (!response.ok || !String(response.headers.get("content-type") || "").includes("application/json")) {
                        continue;
                    }
                    const payload = await response.json();
                    berita = Array.isArray(payload) ? String(payload[0]?.date || "") : "";
                    if (berita) {
                        break;
                    }
                } catch {

                } finally {
                    clearTimeout(timeout);
                }
            }
        } catch {
            berita = "";
        }
        return c.json(ok({
            galeri: latest("SELECT MAX(created_at) as value FROM galleries"),
            agenda: latest("SELECT MAX(created_at) as value FROM agendas WHERE lower(status) = 'scheduled'"),
            pengumuman: latest("SELECT MAX(published_at) as value FROM announcements WHERE lower(status) = 'active'"),
            unduhan: latest("SELECT MAX(created_at) as value FROM downloads"),
            berita
        }));
    });

    app.get("/settings", async (c) => {
        const settings = await db.select().from(schoolSettings).get();
        if (!settings) {
            return c.json(ok(settings));
        }
        const {
            editorPermissions: _editorPermissions,
            editorGroupPermissions: _editorGroupPermissions,
            ...safeSettings
        } = settings as any;
        return c.json(ok(safeSettings));
    });
    app.put("/settings", requireFeature("settings"), async (c) => {
        const body = await c.req.json<Record<string, unknown>>();
        const current = await db.select().from(schoolSettings).get();
        const data = pick(body, ["schoolName", "tagline", "logoUrl", "faviconUrl", "themeColor", "address", "email", "phone", "whatsapp", "socialLinks", "quickLinks", "mapEmbed", "wordpressUrl", "ppdbUrl", "metaDescription", "footerText"]);
        const [row] = current
            ? await db.update(schoolSettings).set(data as never).where(eq(schoolSettings.id, current.id)).returning()
            : await db.insert(schoolSettings).values(data as never).returning();
        return c.json(ok(row));
    });

    app.get("/profile", async (c) => c.json(ok(await db.select().from(schoolProfile).get())));
    app.put("/profile", requireFeature("profile"), async (c) => {
        const body = await c.req.json<Record<string, unknown>>();
        const current = await db.select().from(schoolProfile).get();
        const data = pick(body, ["history", "vision", "mission", "principalName", "principalGreeting", "principalPhotoUrl", "profileSummaryImageUrl", "principalCtaLabel", "principalCtaUrl", "formerPrincipals", "identity", "management", "organization", "accreditation", "location"]);
        if ("mission" in data) {
            data.mission = normalizeBulletList(String(data.mission || ""));
        }
        if ("formerPrincipals" in data) {
            data.formerPrincipals = Array.isArray(data.formerPrincipals)
                ? data.formerPrincipals
                    .map((item, index) => ({
                        name: String((item as Record<string, unknown>)?.name || "").trim(),
                        period: String((item as Record<string, unknown>)?.period || "").trim(),
                        photoUrl: String((item as Record<string, unknown>)?.photoUrl || "").trim(),
                        order: Math.max(1, Number((item as Record<string, unknown>)?.order || index + 1) || index + 1)
                    }))
                    .filter((item) => item.name || item.period || item.photoUrl)
                    .sort((a, b) => a.order - b.order)
                    .slice(0, 6)
                : [];
        }
        const [row] = current
            ? await db.update(schoolProfile).set(data as never).where(eq(schoolProfile.id, current.id)).returning()
            : await db.insert(schoolProfile).values(data as never).returning();
        return c.json(ok(row));
    });

    crud(app, "/majors", majors, "majors", true);
    crud(app, "/teachers", teachers, "teachers", true);

    app.get("/teachers/import/template.csv", requireFeature("teachers"), (c) => {
        return new Response(teacherImportTemplateCsv(), {
            headers: {
                "content-type": "text/csv; charset=utf-8",
                "content-disposition": 'attachment; filename="template-guru-tendik.csv"',
                "cache-control": "no-store"
            }
        });
    });

    app.post("/teachers/import/google-sheets", requireFeature("teachers"), async (c) => {
        try {
            const body = await c.req.json<Record<string, unknown>>();
            const sheetUrl = String(body.url || body.sheetUrl || "").trim();
            const mode = String(body.mode || "upsert").trim() === "replace" ? "replace" : "upsert";
            const imported = await readGoogleSheetTeachers(sheetUrl);
            if (!imported.length) {
                return c.json(fail("Tidak ada data guru yang bisa diimpor."), 400);
            }

            let inserted = 0;
            let updated = 0;
            if (mode === "replace") {
                await db.delete(teachers);
                if (imported.length) {
                    await db.insert(teachers).values(imported as never);
                    inserted = imported.length;
                }
            } else {
                const existingTeachers = await db.select().from(teachers);
                const byName = new Map(existingTeachers.map((teacher) => [teacher.name.toLowerCase(), teacher]));
                for (const row of imported) {
                    const existing = byName.get(row.name.toLowerCase());
                    if (existing) {
                        await db.update(teachers).set({
                            photoUrl: row.photoUrl,
                            position: row.position,
                            subject: row.subject,
                            expertise: row.expertise,
                            status: row.status
                        }).where(eq(teachers.id, existing.id));
                        updated += 1;
                    } else {
                        await db.insert(teachers).values(row as never);
                        inserted += 1;
                    }
                }
            }

            return c.json(ok({imported: imported.length, inserted, updated, mode}));
        } catch (error) {
            const message = error instanceof Error ? error.message : "Import Google Sheets gagal.";
            return c.json(fail(message, 400), 400);
        }
    });

    crud(app, "/facilities", facilities, "facilities", true);
    crud(app, "/galleries", galleries, "galleries", true);
    crud(app, "/gallery-items", galleryItems as never, "galleryItems", true);
    crud(app, "/agendas", agendas as never, "agendas", true);
    crud(app, "/announcements", announcements as never, "announcements", true);
    crud(app, "/articles", articles as never, "articles", true);
    crud(app, "/comments", articleComments as never, "comments", true);
    app.get("/agenda-registrations/export", requireFeature("agendaRegistrations"), async (c) => {
        const agendaId = Number(c.req.query("agendaId") || 0);
        const allAgendas = await db.select().from(agendas);
        const titleById = new Map(allAgendas.map((agenda) => [agenda.id, agenda.title]));
        let rows = await db.select().from(agendaRegistrations).orderBy(asc(agendaRegistrations.agendaId), asc(agendaRegistrations.schoolName), asc(agendaRegistrations.participantName));
        if (agendaId) {
            rows = rows.filter((row) => row.agendaId === agendaId);
        }
        const cell = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
        const csv = ["Agenda,Nama Sekolah,Nama Peserta,Waktu Daftar",
            ...rows.map((row) => [cell(titleById.get(row.agendaId) || row.agendaId), cell(row.schoolName), cell(row.participantName), cell(row.createdAt)].join(","))].join("\r\n");
        return new Response(`\ufeff${csv}`, {
            headers: {
                "Content-Type": "text/csv; charset=utf-8",
                "Content-Disposition": `attachment; filename="pendaftar-agenda${agendaId ? `-${agendaId}` : ""}.csv"`
            }
        });
    });
    crud(app, "/agenda-registrations", agendaRegistrations as never, "agendaRegistrations", true);
    crud(app, "/student-infos", studentInfos as never, "studentInfos", true);
    crud(app, "/student-services", studentServices as never, "studentServices", true);
    crud(app, "/student-announcements", studentAnnouncements as never, "studentAnnouncements", true);
    crud(app, "/student-agendas", studentAgendas as never, "studentAgendas", true);
    crud(app, "/downloads", downloads as never, "downloads", true);
    crud(app, "/banners", banners as never, "banners", true);
    crud(app, "/complaints", complaints as never, "complaints", true);
    crud(app, "/testimonials", testimonials as never, "testimonials", true);

    app.post("/public/testimonials", async (c) => {
        const contentType = String(c.req.header("content-type") || "");
        let body: Record<string, unknown>;
        let photoUrl = "";
        if (contentType.includes("multipart/form-data") || contentType.includes("application/x-www-form-urlencoded")) {
            const form = await c.req.parseBody();
            body = form as Record<string, unknown>;
            const photo = form.photo;
            if (photo instanceof File && photo.size > 0) {
                if (!photo.type.startsWith("image/")) {
                    return c.json(fail("Foto harus berupa file gambar."), 400);
                }
                if (photo.size > 5 * 1024 * 1024) {
                    return c.json(fail("Ukuran foto maksimal 5 MB."), 400);
                }
                const stored = await storeUploadedFile(photo, "testimonials");
                photoUrl = stored.url;
            }
        } else {
            body = await c.req.json<Record<string, unknown>>();
            photoUrl = String(body.photoUrl || "").trim();
        }
        const name = String(body.name || "").trim();
        const message = String(body.message || "").trim();
        if (!name || !message) {
            return c.json(fail("Nama dan testimoni wajib diisi."), 400);
        }
        const [row] = await db.insert(testimonials).values({
            name,
            graduationYear: String(body.graduationYear || "").trim(),
            occupation: String(body.occupation || "").trim(),
            photoUrl,
            whatsapp: socialProfileUrl("whatsapp", String(body.whatsapp || "")),
            telegram: socialProfileUrl("telegram", String(body.telegram || "")),
            instagram: socialProfileUrl("instagram", String(body.instagram || "")),
            tiktok: socialProfileUrl("tiktok", String(body.tiktok || "")),
            facebook: socialProfileUrl("facebook", String(body.facebook || "")),
            youtube: socialProfileUrl("youtube", String(body.youtube || "")),
            message,
            status: "pending"
        }).returning();
        return c.json(ok(row), 201);
    });

    app.post("/messages", async (c) => {
        const body = await c.req.json<Record<string, unknown>>();
        const data = pick(body, ["name", "email", "phone", "subject", "message"]);
        const [row] = await db.insert(messages).values(data as never).returning();
        return c.json(ok(row), 201);
    });

    app.post("/public/complaints", async (c) => {
        let data: Record<string, unknown> = {};
        const contentType = String(c.req.header("content-type") || "");
        if (contentType.includes("multipart/form-data") || contentType.includes("application/x-www-form-urlencoded")) {
            const body = await c.req.parseBody();
            data = pick(body as Record<string, unknown>, ["name", "reporterRole", "classOrUnit", "phone", "email", "category", "title", "complaint", "expectation"]);
            const input = body.attachment;
            if (input instanceof File && input.size > 0) {
                const stored = await storeUploadedFile(input, "complaints");
                data.attachmentUrl = stored.url;
            }
        } else {
            const body = await c.req.json<Record<string, unknown>>();
            data = pick(body, ["name", "reporterRole", "classOrUnit", "phone", "email", "category", "title", "complaint", "attachmentUrl", "expectation"]);
        }
        if (!String(data.name || "").trim()) {
            return c.json(fail("Nama wajib diisi."), 400);
        }
        if (!String(data.title || "").trim()) {
            return c.json(fail("Judul pengaduan wajib diisi."), 400);
        }
        if (!String(data.complaint || "").trim()) {
            return c.json(fail("Isi pengaduan wajib diisi."), 400);
        }
        const [row] = await db.insert(complaints).values(data as never).returning();
        return c.json(ok(row), 201);
    });

    app.get("/messages", requireFeature("messages"), async (c) => c.json(ok(await db.select().from(messages).orderBy(desc(messages.id)))));
    app.get("/messages/:id", requireFeature("messages"), async (c) => {
        const row = await db.select().from(messages).where(eq(messages.id, Number(c.req.param("id")))).get();
        if (!row) {
            return c.json(fail("Data tidak ditemukan.", 404), 404);
        }
        return c.json(ok(row));
    });
    app.put("/messages/:id", requireFeature("messages"), async (c) => {
        const body = await c.req.json<Record<string, unknown>>();
        const data = pick(body, ["name", "email", "phone", "subject", "message", "status"]);
        const [row] = await db.update(messages).set(data as never).where(eq(messages.id, Number(c.req.param("id")))).returning();
        if (!row) {
            return c.json(fail("Data tidak ditemukan.", 404), 404);
        }
        return c.json(ok(row));
    });
    app.delete("/messages/:id", requireFeature("messages"), async (c) => {
        await db.delete(messages).where(eq(messages.id, Number(c.req.param("id"))));
        return c.json(ok({deleted: true}));
    });

    app.post("/upload", requireFeature("upload"), async (c) => {
        const body = await c.req.parseBody();
        const input = body.file;
        if (!(input instanceof File)) {
            return c.json(fail("Field file wajib diisi."), 400);
        }
        const stored = await storeUploadedFile(input);
        const [row] = await db.insert(files).values({
            ...stored
        }).returning();
        return c.json(ok(row), 201);
    });

    app.get("/stats", requireAuthenticated, async (c) => {
        const count = (table: string) => Number((sqlite.prepare(`SELECT COUNT(*) as count
                                                                 FROM ${table}`).get() as {
            count?: number
        } | undefined)?.count ?? 0);
        const countWhere = (table: string, column: string, value: string) =>
            Number((sqlite.prepare(`SELECT COUNT(*) as count
                                    FROM ${table}
                                    WHERE ${column} = ?`).get(value) as { count?: number } | undefined)?.count ?? 0);
        const stats: Record<string, unknown> = {
            majors: count("majors"),
            teachers: count("teachers"),
            galleries: count("galleries"),
            agendas: count("agendas"),
            announcements: count("announcements"),
            studentInfos: count("student_infos"),
            studentServices: count("student_services"),
            studentAnnouncements: count("student_announcements"),
            studentAgendas: count("student_agendas"),
            downloads: count("downloads"),
            messages: count("messages"),
            complaints: count("complaints"),
            testimonials: count("testimonials"),
            newMessages: countWhere("messages", "status", "new"),
            newComplaints: countWhere("complaints", "status", "new"),
            pendingTestimonials: countWhere("testimonials", "status", "pending"),
            pendingComments: countWhere("article_comments", "status", "pending"),
            pendingWorkshopSubmissions: countWhere("workshop_submissions", "status", "pending"),
            draftArticles: countWhere("articles", "status", "draft"),
            draftAnnouncements: countWhere("announcements", "status", "draft"),
            draftAgendas: countWhere("agendas", "status", "draft"),
            draftStudentInfos: countWhere("student_infos", "status", "draft"),
            draftStudentAnnouncements: countWhere("student_announcements", "status", "draft"),
            draftStudentAgendas: countWhere("student_agendas", "status", "draft"),
            users: count("users"),
            storageMode: storageMode()
        };
        const user = (c as any).get("user");
        if (user?.role === "admin") {
            return c.json(ok(stats));
        }
        const permissions = new Set((c as any).get("editorPermissions") || []);
        const aliases: Record<string, string> = {
            newMessages: "messages",
            newComplaints: "complaints",
            pendingTestimonials: "testimonials",
            pendingComments: "comments",
            pendingWorkshopSubmissions: "agendas",
            draftArticles: "articles",
            draftAnnouncements: "announcements",
            draftAgendas: "agendas",
            draftStudentInfos: "studentInfos",
            draftStudentAnnouncements: "studentAnnouncements",
            draftStudentAgendas: "studentAgendas"
        };
        return c.json(ok(Object.fromEntries(Object.entries(stats).filter(([key]) => key === "storageMode" || permissions.has(aliases[key] || key)))));
    });

    return app;
}
