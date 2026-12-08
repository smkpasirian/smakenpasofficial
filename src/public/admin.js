const root = document.querySelector("#admin");
const themeStorageKey = "websmakenpas-theme";
let currentAdminUser = null;
const resources = {
    majors: {
        title: "Program Keahlian",
        path: "/api/majors",
        fields: ["name", "slug", "fieldCategory", "profileMarkdown", "profileCtaLabel", "profileCtaUrl", "instagram", "tiktok", "facebook", "youtube", "description", "competencies", "careerProspects", "practiceFacilities", "productiveTeachers", "achievements", "imageUrl", "isFeatured"]
    },
    teachers: {
        title: "Guru & Tendik",
        path: "/api/teachers",
        fields: ["name", "photoUrl", "position", "subject", "expertise", "status"]
    },
    facilities: {
        title: "Fasilitas",
        path: "/api/facilities",
        fields: ["name", "description", "imageUrl", "isFeatured"]
    },
    galleries: {
        title: "Galeri",
        path: "/api/galleries",
        fields: ["title", "slug", "category", "description", "coverUrl", "albumUrl", "showOnHome"]
    },
    agendas: {
        title: "Agenda",
        path: "/api/agendas",
        fields: ["title", "startDate", "endDate", "location", "description", "status", "registrationEnabled", "registrationSchools", "workshopEnabled"]
    },
    agendaRegistrations: {
        title: "Pendaftar Agenda",
        path: "/api/agenda-registrations",
        fields: ["agendaId", "schoolName", "participantName"]
    },
    announcements: {
        title: "Pengumuman",
        path: "/api/announcements",
        fields: ["title", "content", "isPriority", "attachmentUrl", "status", "publishedAt"]
    },
    articles: {
        title: "Berita",
        path: "/api/articles",
        fields: ["title", "slug", "excerpt", "content", "coverUrl", "status", "rubric", "category", "majorId", "publishedAt"]
    },
    comments: {title: "Komentar Berita", path: "/api/comments", fields: ["name", "body", "status", "articleId"]},
    studentInfos: {
        title: "Info Siswa",
        path: "/api/student-infos",
        fields: ["title", "category", "content", "isPriority", "attachmentUrl", "status", "publishedAt"]
    },
    studentServices: {
        title: "Layanan Siswa",
        path: "/api/student-services",
        fields: ["title", "description", "url", "icon", "sortOrder", "isActive"]
    },
    studentAnnouncements: {
        title: "Pengumuman Siswa",
        path: "/api/student-announcements",
        fields: ["title", "content", "isPriority", "attachmentUrl", "status", "publishedAt"]
    },
    studentAgendas: {
        title: "Agenda Siswa",
        path: "/api/student-agendas",
        fields: ["title", "startDate", "endDate", "location", "description", "registrationUrl", "status"]
    },
    downloads: {
        title: "File Unduhan",
        path: "/api/downloads",
        fields: ["title", "category", "description", "fileUrl", "fileType", "fileSize"]
    },
    banners: {
        title: "Banner",
        path: "/api/banners",
        fields: ["title", "subtitle", "imageUrl", "ctaLabel", "ctaUrl", "sortOrder", "isActive"]
    },
    messages: {
        title: "Pesan Masuk",
        path: "/api/messages",
        fields: ["name", "email", "phone", "subject", "message", "status"]
    },
    complaints: {
        title: "Pengaduan",
        path: "/api/complaints",
        fields: ["name", "reporterRole", "classOrUnit", "phone", "email", "category", "title", "complaint", "attachmentUrl", "expectation", "status"]
    },
    testimonials: {
        title: "Testimoni Alumni",
        path: "/api/testimonials",
        fields: ["name", "graduationYear", "occupation", "photoUrl", "whatsapp", "telegram", "instagram", "tiktok", "facebook", "youtube", "message", "status"]
    },
    users: {title: "User & Login", path: "/api/users", fields: ["name", "username", "email", "password", "role"]}
};

const adminMenuGroups = [
    {
        title: "Dashboard",
        items: [
            ["overview", "Ringkasan"]
        ]
    },
    {
        title: "Website",
        items: [
            ["settings", "Pengaturan Website"],
            ["profile", "Profil Sekolah"],
            ["banners", resources.banners.title]
        ]
    },
    {
        title: "Konten Sekolah",
        items: [
            ["majors", resources.majors.title],
            ["teachers", resources.teachers.title],
            ["facilities", resources.facilities.title],
            ["galleries", resources.galleries.title],
            ["testimonials", resources.testimonials.title]
        ]
    },
    {
        title: "Informasi Umum",
        items: [
            ["articles", resources.articles.title],
            ["comments", resources.comments.title],
            ["agendas", resources.agendas.title],
            ["agendaRegistrations", resources.agendaRegistrations.title],
            ["announcements", resources.announcements.title],
            ["downloads", resources.downloads.title],
            ["upload", "Upload File"]
        ]
    },
    {
        title: "Portal Siswa",
        items: [
            ["studentInfos", resources.studentInfos.title],
            ["studentServices", resources.studentServices.title],
            ["studentAnnouncements", resources.studentAnnouncements.title],
            ["studentAgendas", resources.studentAgendas.title]
        ]
    },
    {
        title: "Komunikasi",
        items: [
            ["messages", resources.messages.title],
            ["complaints", resources.complaints.title]
        ]
    },
    {
        title: "Sistem",
        items: [
            ["editorAccess", "Akses Editor"],
            ["users", resources.users.title]
        ]
    },
    {
        title: "Akun",
        items: [
            ["theme", "Mode Gelap", "theme"],
            ["logout", "Keluar"]
        ]
    }
];

let active = "majors";
let rows = [];
let complaintStatusFilter = "all";
let articleRubricFilter = "all";
let workshopSubmissionFilter = "pending";
let teacherSearchQuery = "";
let userSearchQuery = "";
let userRoleFilter = "";
let adminActionsBound = false;

const editorFeatureLabels = {
    settings: "Pengaturan Website",
    profile: "Profil Sekolah",
    banners: "Banner",
    majors: "Program Keahlian",
    teachers: "Guru & Tendik",
    facilities: "Fasilitas",
    galleries: "Galeri",
    galleryItems: "Item Galeri",
    agendas: "Agenda Umum",
    announcements: "Pengumuman Umum",
    articles: "Berita",
    comments: "Komentar Berita",
    agendaRegistrations: "Pendaftar Agenda",
    downloads: "File Unduhan",
    studentInfos: "Info Siswa",
    studentServices: "Layanan Siswa",
    studentAnnouncements: "Pengumuman Siswa",
    studentAgendas: "Agenda Siswa",
    messages: "Pesan Masuk",
    complaints: "Pengaduan",
    testimonials: "Testimoni Alumni",
    upload: "Upload File"
};

const editorGroups = [
    {key: "humas", label: "Waka Humas"},
    {key: "kurikulum", label: "Waka Kurikulum"},
    {key: "kesiswaan", label: "Waka Kesiswaan"},
    {key: "sarpras", label: "Waka Sarpras"},
    {key: "konsentrasi", label: "Ketua Konsentrasi Keahlian"},
    {key: "tu", label: "Tata Usaha"},
    {key: "penulis", label: "Guru Penulis"}
];

const editorGroupLabels = Object.fromEntries(editorGroups.map((group) => [group.key, group.label]));

// Resource berstatus publikasi yang bagi editor terkunci ke Draf.
const editorDraftLockedPaths = new Set([
    "/api/articles", "/api/announcements", "/api/student-infos",
    "/api/student-announcements", "/api/agendas", "/api/student-agendas"
]);

const statsLabels = {
    majors: "Program Keahlian",
    teachers: "Guru & Tendik",
    galleries: "Galeri",
    agendas: "Agenda",
    announcements: "Pengumuman",
    studentInfos: "Info Siswa",
    studentServices: "Layanan Siswa",
    studentAnnouncements: "Pengumuman Siswa",
    studentAgendas: "Agenda Siswa",
    downloads: "File Unduhan",
    messages: "Pesan Masuk",
    complaints: "Pengaduan",
    testimonials: "Testimoni Alumni",
    newMessages: "Pesan Baru",
    newComplaints: "Pengaduan Baru",
    pendingTestimonials: "Testimoni Baru",
    pendingComments: "Komentar Menunggu",
    pendingWorkshopSubmissions: "Tugas Workshop Menunggu",
    draftArticles: "Draf Berita",
    draftAnnouncements: "Draf Pengumuman",
    draftAgendas: "Draf Agenda",
    draftStudentInfos: "Draf Info Siswa",
    draftStudentAnnouncements: "Draf Pengumuman Siswa",
    draftStudentAgendas: "Draf Agenda Siswa",
    users: "User & Login"
};

const settingsFields = ["schoolName", "tagline", "logoUrl", "faviconUrl", "themeColor", "address", "email", "phone", "whatsapp", "wordpressUrl", "ppdbUrl", "metaDescription", "footerText"];
const profileFields = ["history", "vision", "mission", "principalName", "principalGreeting", "principalPhotoUrl", "profileSummaryImageUrl", "principalCtaLabel", "principalCtaUrl", "organization", "accreditation", "location"];
const formerPrincipalSlots = 6;
const markdownFields = new Set([
    "tagline", "metaDescription", "footerText", "history", "vision", "mission", "principalGreeting", "organization",
    "profileMarkdown", "description", "competencies", "careerProspects", "practiceFacilities", "productiveTeachers",
    "achievements", "content", "subtitle", "message", "complaint", "expectation"
]);
const quickLinkIconOptions = ["report", "briefcase", "shield", "graduation", "globe", "book", "download", "link"];
const quickLinkToneOptions = ["aqua", "violet", "gold"];
const imageUploadFieldConfig = {
    imageUrl: {
        title: "Upload gambar",
        description: "Unggah gambar ke storage aplikasi/RustFS lalu URL diisi otomatis.",
        successText: "Gambar berhasil diupload."
    },
    photoUrl: {
        title: "Upload foto",
        description: "Unggah foto ke storage aplikasi/RustFS lalu URL diisi otomatis.",
        successText: "Foto berhasil diupload."
    },
    coverUrl: {
        title: "Upload cover",
        description: "Unggah gambar cover ke storage aplikasi/RustFS lalu URL diisi otomatis.",
        successText: "Cover berhasil diupload."
    },
    logoUrl: {
        title: "Upload logo sekolah",
        description: "Unggah logo sekolah ke storage aplikasi/RustFS lalu URL diisi otomatis.",
        successText: "Logo sekolah berhasil diupload."
    },
    faviconUrl: {
        title: "Upload favicon",
        description: "Unggah favicon ke storage aplikasi/RustFS lalu URL diisi otomatis.",
        successText: "Favicon berhasil diupload."
    },
    principalPhotoUrl: {
        title: "Upload foto kepala sekolah",
        description: "Unggah foto kepala sekolah ke storage aplikasi/RustFS lalu URL diisi otomatis.",
        successText: "Foto kepala sekolah berhasil diupload."
    },
    profileSummaryImageUrl: {
        title: "Upload gambar profil singkat sekolah",
        description: "Unggah gambar untuk panel Profil Singkat Sekolah di beranda lalu URL diisi otomatis.",
        successText: "Gambar profil singkat sekolah berhasil diupload."
    }
};
const managementEditorBlueprint = [
    {
        key: "kurikulum",
        label: "Kurikulum",
        defaultLead: "Mengatur arah pembelajaran agar selaras dengan kebutuhan sekolah, industri, dan capaian lulusan.",
        defaultPoints: [
            "Penyusunan perangkat ajar dan kalender akademik.",
            "Koordinasi pembelajaran lintas mata pelajaran dan jurusan.",
            "Evaluasi hasil belajar, asesmen, dan tindak lanjut mutu.",
            "Sinkronisasi dengan kebutuhan DUDIKA dan dunia kerja."
        ],
        defaultResources: []
    },
    {
        key: "kesiswaan",
        label: "Kesiswaan",
        defaultLead: "Membina peserta didik agar disiplin, berkembang, dan aktif dalam kegiatan sekolah.",
        defaultPoints: [
            "Pembinaan disiplin, tata tertib, dan budaya positif.",
            "Pendampingan OSIS, ekstrakurikuler, dan kepemimpinan siswa.",
            "Pemantauan absensi, kedisiplinan, dan kesejahteraan siswa.",
            "Koordinasi layanan BK dan pengembangan prestasi non-akademik."
        ],
        defaultResources: []
    },
    {
        key: "prasaranasarana",
        label: "Prasarana dan Sarana",
        defaultLead: "Menjaga ruang belajar, laboratorium, dan inventaris sekolah tetap layak, aman, dan siap pakai.",
        defaultPoints: [
            "Pendataan dan pemeliharaan ruang, alat, dan inventaris.",
            "Pengaturan penggunaan laboratorium, kelas, dan fasilitas umum.",
            "Perencanaan kebutuhan pengadaan dan perbaikan fasilitas.",
            "Monitoring kebersihan, keamanan, dan kelayakan sarana."
        ],
        defaultResources: []
    },
    {
        key: "humas",
        label: "Humas",
        defaultLead: "Menjaga komunikasi dengan orang tua, mitra industri, dan masyarakat agar sekolah tetap terbuka dan relevan.",
        defaultPoints: [
            "Kemitraan dengan industri, dunia kerja, dan lembaga eksternal.",
            "Publikasi kegiatan sekolah dan pengelolaan informasi resmi.",
            "Koordinasi layanan informasi untuk orang tua dan masyarakat.",
            "Dukungan promosi sekolah, PPDB, dan citra institusi."
        ],
        defaultResources: []
    }
];

const identityEditorBlueprint = [
    {
        title: "Identitas Kepala Sekolah",
        fields: [
            ["principalIdentityName", "Nama Lengkap", "text", "Dermawan Triwahyono,ST,MM"],
            ["principalIdentityBirth", "Tempat & Tanggal Lahir", "text", "Lumajang,03 Maret 1976"],
            ["principalIdentityAddress", "Alamat", "textarea", "Dsn. Krajan RT.18/ RW.05\nDesa Yosowilangun Lor\nKec. Yosowilangun, Kab. Lumajang"],
            ["principalIdentityPhone", "Telepon Rumah/HP", "text", "085236083132"],
            ["principalIdentityDecreeNumber", "Nomor SK", "text", "800/9767/204/2025"],
            ["principalIdentityDecreeDate", "Tanggal SK", "text", "09 Mei 2025"],
            ["principalIdentityAppointingOfficial", "Pejabat yang mengangkat", "textarea", "Dra. Hj. Khofifah Indar Parawansa, M.Si\nGubernur Jawa Timur"]
        ]
    },
    {
        title: "Komite Sekolah",
        fields: [
            ["committeeMembers", "Jumlah Anggota", "text", "5 orang"],
            ["committeeChair", "Ketua", "text", "Sugeng Ngabekti"],
            ["committeeDecreeNumber", "Nomor SK pengangkatan", "text", "421.5/001/101.6.5.17/2023"],
            ["committeeDecreeDate", "Tanggal SK pengangkatan", "text", "3 Agustus 2023"]
        ]
    }
];

function sanitizeFormerPrincipals(items) {
    return Array.from({length: formerPrincipalSlots}, (_, index) => {
        const current = Array.isArray(items) ? items[index] || {} : {};
        return {
            name: String(current?.name || "").trim(),
            period: String(current?.period || "").trim(),
            photoUrl: String(current?.photoUrl || "").trim(),
            order: Math.max(1, Number(current?.order || index + 1) || index + 1)
        };
    });
}

function getPreferredTheme() {
    const saved = localStorage.getItem(themeStorageKey);
    if (saved === "dark" || saved === "light") return saved;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
        button.textContent = theme === "dark" ? "Mode Terang" : "Mode Gelap";
        button.setAttribute("aria-pressed", String(theme === "dark"));
    });
}

function toggleTheme() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem(themeStorageKey, next);
    applyTheme(next);
}

applyTheme(getPreferredTheme());

function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[ch]));
}

function notify(message, type = "success") {
    let stack = document.querySelector(".toast-stack");
    if (!stack) {
        stack = document.createElement("div");
        stack.className = "toast-stack";
        document.body.appendChild(stack);
    }
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.setAttribute("role", type === "error" ? "alert" : "status");
    toast.setAttribute("aria-live", type === "error" ? "assertive" : "polite");
    toast.style.setProperty("--toast-duration", "5000ms");
    const icons = {
        success: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>',
        error: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8v5M12 17h.01"/><circle cx="12" cy="12" r="9"/></svg>',
        warning: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 9v4M12 17h.01"/><path d="M10.3 4.6 3.1 17a2 2 0 0 0 1.7 3h14.4a2 2 0 0 0 1.7-3L13.7 4.6a2 2 0 0 0-3.4 0Z"/></svg>'
    };
    toast.innerHTML = `
    <span class="toast-icon">${icons[type] || icons.success}</span>
    <span class="toast-content">${esc(message)}</span>
    <button class="toast-close" type="button" aria-label="Tutup notifikasi">&times;</button>
    <span class="toast-bar" aria-hidden="true"></span>`;
    stack.appendChild(toast);
    let removeTimer;
    const dismiss = () => {
        clearTimeout(removeTimer);
        toast.classList.remove("show");
        setTimeout(() => toast.remove(), 240);
    };
    toast.querySelector(".toast-close")?.addEventListener("click", dismiss);
    requestAnimationFrame(() => toast.classList.add("show"));
    removeTimer = setTimeout(dismiss, 5000);
}

function confirmAction({title = "Konfirmasi", message, confirmLabel = "Lanjutkan", danger = false}) {
    return new Promise((resolve) => {
        const dialog = document.createElement("div");
        dialog.className = "confirm-dialog";
        dialog.innerHTML = `
      <div class="confirm-dialog-backdrop" data-confirm-cancel></div>
      <section class="confirm-dialog-box" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message">
        <span class="confirm-dialog-icon ${danger ? "danger" : ""}" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M12 8v5M12 17h.01"/><circle cx="12" cy="12" r="9"/></svg>
        </span>
        <div>
          <h3 id="confirm-title">${esc(title)}</h3>
          <p id="confirm-message">${esc(message)}</p>
        </div>
        <div class="confirm-dialog-actions">
          <button class="btn ghost" type="button" data-confirm-cancel>Batal</button>
          <button class="btn ${danger ? "danger" : ""}" type="button" data-confirm-accept>${esc(confirmLabel)}</button>
        </div>
      </section>`;
        document.body.appendChild(dialog);

        let settled = false;
        const finish = (value) => {
            if (settled) return;
            settled = true;
            document.removeEventListener("keydown", onKeydown);
            dialog.classList.remove("open");
            setTimeout(() => dialog.remove(), 220);
            resolve(value);
        };
        const onKeydown = (event) => {
            if (event.key === "Escape") finish(false);
        };
        dialog.querySelectorAll("[data-confirm-cancel]").forEach((button) => button.addEventListener("click", () => finish(false)));
        dialog.querySelector("[data-confirm-accept]")?.addEventListener("click", () => finish(true));
        document.addEventListener("keydown", onKeydown);
        requestAnimationFrame(() => {
            dialog.classList.add("open");
            dialog.querySelector("[data-confirm-accept]")?.focus();
        });
    });
}

async function api(path, options = {}) {
    const res = await fetch(path, {
        ...options,
        headers: {"Content-Type": "application/json", ...(options.headers || {})}
    });
    const raw = await res.text();
    let json;
    try {
        json = raw ? JSON.parse(raw) : null;
    } catch {
        throw new Error(raw || `Terjadi kesalahan (HTTP ${res.status})`);
    }
    if (!json?.ok) throw new Error(json?.error?.message || `Terjadi kesalahan (HTTP ${res.status})`);
    return json.data;
}

function fieldLabel(field) {
    if (field === "rubric") return "Rubrik";
    if (field === "majorId") return "Jurusan Terkait";
    if (field === "body") return "Isi Komentar";
    if (field === "articleId") return "ID Artikel";
    if (field === "agendaId") return "ID Agenda";
    if (field === "schoolName") return "Nama Sekolah";
    if (field === "participantName") return "Nama Peserta";
    if (field === "registrationEnabled") return "Aktifkan Pendaftaran Delegasi Peserta";
    if (field === "workshopEnabled") return "Aktifkan Ruang Workshop";
    if (field === "registrationSchools") return "Daftar Sekolah Pilihan (satu per baris)";
    if (field === "profileCompleted") return "Profil Lengkap";
    if (field === "lastLoginAt") return "Login Terakhir";
    if (field === "districtName") return "Kecamatan";
    if (field === "villageName") return "Desa/Kelurahan";
    if (field === "profileMarkdown") return "Profil Konsentrasi (Markdown)";
    if (field === "profileCtaLabel") return "Label CTA Profil";
    if (field === "profileCtaUrl") return "URL CTA Profil";
    if (field === "albumUrl") return "URL Album Google Photos";
    return field
        .replace(/([A-Z])/g, " $1")
        .replace(/^./, (ch) => ch.toUpperCase())
        .replace("Field Category", "Bidang Keahlian")
        .replace("Url", "URL");
}

function formatAdminDate(value) {
    if (!value) return "-";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat("id-ID", {dateStyle: "medium", timeStyle: "short"}).format(date);
}

function formatComplaintDate(value) {
    if (!value) return "—";
    const raw = String(value).trim();
    if (!raw) return "—";
    // SQLite CURRENT_TIMESTAMP tersimpan sebagai UTC tanpa penanda zona waktu
    // ("YYYY-MM-DD HH:MM:SS"), jadi nilai naif seperti itu dibaca sebagai UTC.
    const normalized = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(raw)
        ? `${raw.replace(" ", "T")}Z`
        : raw;
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) return raw;
    return new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        dateStyle: "medium",
        timeStyle: "short"
    }).format(date);
}

function userRoleLabel(row) {
    if (row.role === "admin") return "Admin";
    if (row.role === "editor") {
        const groupLabel = editorGroupLabels[row.editorGroup];
        return groupLabel ? `Editor · ${groupLabel}` : "Editor";
    }
    return "User Publik";
}

function isBooleanField(field) {
    return ["isFeatured", "showOnHome", "isPriority", "isActive", "registrationEnabled", "workshopEnabled"].includes(field);
}

function markdownField(field, value, {rows = 8, hint = "", label = fieldLabel(field)} = {}) {
    return `<div class="field markdown-field" data-markdown-field>
    <label>${esc(label)}</label>
    <div class="markdown-toolbar" role="toolbar" aria-label="Format Markdown">
      <button type="button" data-markdown-action="heading" title="Heading">H2</button>
      <button type="button" data-markdown-action="bold" title="Tebal"><strong>B</strong></button>
      <button type="button" data-markdown-action="italic" title="Miring"><em>I</em></button>
      <button type="button" data-markdown-action="bullet" title="Daftar poin">&#8226;</button>
      <button type="button" data-markdown-action="number" title="Daftar nomor">1.</button>
      <button type="button" data-markdown-action="quote" title="Kutipan">&#10077;</button>
      <button type="button" data-markdown-action="code" title="Kode">&lt;/&gt;</button>
      <button type="button" data-markdown-action="link" title="Tautan">&#128279;</button>
      <span class="markdown-toolbar-separator" aria-hidden="true"></span>
      <button type="button" data-markdown-align="left" title="Rata kiri">L</button>
      <button type="button" data-markdown-align="center" title="Rata tengah">C</button>
      <button type="button" data-markdown-align="right" title="Rata kanan">R</button>
      <button type="button" data-markdown-align="justify" title="Rata kiri kanan">J</button>
    </div>
    <textarea name="${field}" rows="${rows}" data-markdown-input placeholder="Tulis konten menggunakan Markdown">${value}</textarea>
    ${hint || '<p class="hint">Mendukung heading, teks tebal/miring, daftar, kutipan, kode, tautan, dan alignment.</p>'}
    <details class="markdown-preview-panel">
      <summary>Preview Markdown</summary>
      <div class="markdown-preview" data-markdown-preview></div>
    </details>
  </div>`;
}

function formFields(config, item = {}) {
    return config.fields.map((field) => {
        const value = esc(item[field] ?? "");
        if (field === "rubric") {
            // Rubrik hanya untuk artikel. Admin memilih; penulis otomatis Serambi
            // (ditegakkan server); editor kelompok lain tidak melihat kontrol ini.
            if (config.path !== "/api/articles") return "";
            if (currentAdminUser?.role === "admin") {
                const selected = String(item[field] || "berita").trim().toLowerCase() === "serambi" ? "serambi" : "berita";
                return `<div class="field"><label>${fieldLabel(field)}</label><select name="${field}">
          <option value="berita" ${selected === "berita" ? "selected" : ""}>Berita</option>
          <option value="serambi" ${selected === "serambi" ? "selected" : ""}>Serambi Guru</option>
        </select><p class="hint">Tulisan Serambi Guru tampil di halaman /serambi, bukan di daftar Berita.</p></div>`;
            }
            if (currentAdminUser?.role === "editor" && currentAdminUser?.editorGroup === "penulis") {
                return `<div class="field"><label>${fieldLabel(field)}</label><p class="hint">Rubrik: Serambi Guru (otomatis untuk penulis)</p></div>`;
            }
            return "";
        }
        if (field === "category" && config.path === "/api/articles") {
            const options = ["Prestasi", "Kegiatan", "Pengumuman", "Umum"];
            const selected = options.includes(String(item[field] || "").trim()) ? String(item[field]).trim() : "Umum";
            return `<div class="field"><label>Kategori Berita</label><select name="${field}">
        ${options.map((option) => `<option value="${option}" ${selected === option ? "selected" : ""}>${option}</option>`).join("")}
      </select><p class="hint">Kategori tampil sebagai label pada kartu dan halaman berita.</p></div>`;
        }
        if (field === "majorId") {
            // Jurusan Terkait hanya untuk artikel. Admin memilih dari daftar
            // jurusan; ketua konsentrasi yang terikat jurusan otomatis ditandai
            // jurusannya sendiri (ditegakkan server); editor lain tidak melihat
            // kontrol ini. Pilihan jurusan dimuat async di openForm.
            if (config.path !== "/api/articles") return "";
            if (currentAdminUser?.role === "admin") {
                const selectedMajor = Number(item[field] || 0);
                return `<div class="field"><label>${fieldLabel(field)}</label><select name="${field}" data-article-major-select data-selected="${selectedMajor}">
          <option value="" ${selectedMajor === 0 ? "selected" : ""}>Tidak ada</option>
        </select><p class="hint">Berita bertanda jurusan tampil juga di blok Berita &amp; Kegiatan Jurusan pada halaman jurusan itu.</p></div>`;
            }
            if (currentAdminUser?.role === "editor" && currentAdminUser?.editorGroup === "konsentrasi" && Number(currentAdminUser?.majorId || 0) > 0) {
                return `<div class="field"><label>${fieldLabel(field)}</label><p class="hint">Jurusan Terkait: <span data-article-major-name>jurusan Anda</span> (otomatis)</p></div>`;
            }
            return "";
        }
        if (field === "status") {
            const selected = String(item[field] || "").trim().toLowerCase();
            const statusOptions = config.path === "/api/articles"
                ? [["published", "Terbit"], ["draft", "Draf"], ["archived", "Arsip"]]
                : config.path === "/api/agendas" || config.path === "/api/student-agendas"
                    ? [["scheduled", "Scheduled"], ["draft", "Draft"], ["cancelled", "Cancelled"]]
                    : config.path === "/api/announcements" || config.path === "/api/student-announcements" || config.path === "/api/student-infos"
                        ? [["active", "Active"], ["draft", "Draft"], ["archived", "Archived"]]
                        : config.path === "/api/teachers"
                            ? [["active", "Active"], ["inactive", "Inactive"]]
                            : config.path === "/api/messages"
                                ? [["new", "New"], ["read", "Read"], ["replied", "Replied"]]
                                : config.path === "/api/complaints"
                                    ? [["new", "New"], ["reviewed", "Reviewed"], ["resolved", "Resolved"]]
                                    : config.path === "/api/testimonials" || config.path === "/api/comments"
                                        ? [["pending", "Pending"], ["approved", "Approved"], ["rejected", "Rejected"]]
                                        : [];
            if (statusOptions.length) {
                if (currentAdminUser?.role === "editor" && editorDraftLockedPaths.has(config.path)) {
                    return `<div class="field"><label>${fieldLabel(field)}</label><select name="${field}" disabled>
            <option value="draft" selected>Draf</option>
          </select><p class="hint">Editor hanya dapat menyimpan Draf — penerbitan dilakukan Admin.</p></div>`;
                }
                const fallback = statusOptions[0][0];
                return `<div class="field"><label>${fieldLabel(field)}</label><select name="${field}">
          ${statusOptions.map(([optionValue, label]) => `<option value="${optionValue}" ${selected === optionValue || (!selected && optionValue === fallback) ? "selected" : ""}>${label}</option>`).join("")}
        </select></div>`;
            }
        }
        if (field === "fieldCategory") {
            const options = [
                ["tkb", "Teknologi Konstruksi dan Bangunan"],
                ["tmr", "Teknologi Manufaktur dan Rekayasa"],
                ["ti", "Teknologi Informasi"],
                ["bm", "Bisnis dan Manajemen"],
                ["sek", "Seni dan Ekonomi Kreatif"]
            ];
            const selected = String(item[field] || "").trim();
            return `<div class="field"><label>${fieldLabel(field)}</label><select name="${field}">
        <option value="">Pilih bidang keahlian</option>
        ${options.map(([value, label]) => `<option value="${value}" ${selected === value ? "selected" : ""}>${label}</option>`).join("")}
      </select><p class="hint">Bidang ini dipakai untuk mengelompokkan kartu jurusan di halaman publik.</p></div>`;
        }
        if (field === "profileMarkdown") {
            return markdownField(field, value, {
                rows: 18,
                hint: '<p class="hint">Gunakan heading (# / ## / ###), poin per baris, dan teks tebal (**...**) agar halaman profil tampil rapi.</p>'
            });
        }
        if (field === "profileCtaUrl") {
            return `<div class="field"><label>${fieldLabel(field)}</label><input name="${field}" value="${value}" placeholder="https://..."><p class="hint">Tautan eksternal untuk album foto/video jurusan, galeri, atau halaman dokumentasi.</p></div>`;
        }
        if (field === "profileCtaLabel") {
            return `<div class="field"><label>${fieldLabel(field)}</label><input name="${field}" value="${value}" placeholder="Lihat Album Foto/Video"></div>`;
        }
        if (field === "role") {
            const selected = String(item[field] || "admin");
            const groupSelected = String(item.editorGroup || "");
            const majorSelected = Number(item.majorId || 0);
            const editorHidden = selected === "editor" ? "" : " hidden";
            return `<div class="field"><label>${fieldLabel(field)}</label><select name="${field}">
        <option value="admin" ${selected === "admin" ? "selected" : ""}>Admin</option>
        <option value="editor" ${selected === "editor" ? "selected" : ""}>Editor</option>
        <option value="user" ${selected === "user" ? "selected" : ""}>User Publik</option>
      </select><p class="hint">Admin dan Editor dapat masuk panel admin. User Publik hanya untuk login website.</p></div>
      <div class="field" data-editor-group-field${editorHidden}><label>Kelompok Editor</label><select name="editorGroup">
        <option value="" ${groupSelected === "" ? "selected" : ""}>Tanpa kelompok (izin umum)</option>
        ${editorGroups.map((group) => `<option value="${group.key}" ${groupSelected === group.key ? "selected" : ""}>${group.label}</option>`).join("")}
      </select><p class="hint">Izin fitur editor mengikuti kelompoknya. Tanpa kelompok, editor memakai izin umum di menu Akses Editor.</p>
      <p class="hint" data-penulis-domain-hint${groupSelected === "penulis" ? "" : " hidden"}>Khusus Guru Penulis: email wajib @guru.smk.belajar.id atau @guru.sma.belajar.id.</p></div>
      <div class="field" data-editor-major-field${editorHidden}><label>Konsentrasi Keahlian</label><select name="majorId" data-major-select data-selected="${majorSelected}">
        <option value="0" ${majorSelected === 0 ? "selected" : ""}>Tidak dibatasi</option>
      </select><p class="hint">Khusus Ketua Konsentrasi Keahlian: editor hanya dapat melihat dan menyunting jurusan ini.</p></div>`;
        }
        if (isBooleanField(field)) {
            return `<div class="field"><label><input type="checkbox" name="${field}" ${item[field] ? "checked" : ""}> ${fieldLabel(field)}</label></div>`;
        }
        if (["whatsapp", "telegram", "instagram", "tiktok", "facebook", "youtube"].includes(field)) {
            const placeholders = {
                whatsapp: "nomor WhatsApp atau URL",
                telegram: "username Telegram atau URL",
                instagram: "username Instagram atau URL",
                tiktok: "username TikTok atau URL",
                facebook: "username Facebook atau URL",
                youtube: "handle YouTube atau URL"
            };
            const placeholder = placeholders[field];
            return `<div class="field"><label>${fieldLabel(field)}</label><input name="${field}" value="${value}" placeholder="${placeholder}"></div>`;
        }
        if (field === "body") {
            return `<div class="field"><label>${fieldLabel(field)}</label><textarea name="${field}" rows="4">${value}</textarea></div>`;
        }
        if (field === "registrationSchools") {
            return `<div class="field"><label>${fieldLabel(field)}</label><textarea name="${field}" rows="7" placeholder="Satu nama sekolah per baris">${value}</textarea><p class="hint">Nama sekolah pada daftar ini menjadi pilihan dropdown formulir delegasi peserta di halaman agenda.</p></div>`;
        }
        if (["description", "content", "competencies", "careerProspects", "practiceFacilities", "achievements", "message", "subtitle", "complaint", "expectation", "mission"].includes(field)) {
            const hint = field === "mission" ? '<p class="hint">Satu poin per baris. Contoh: 1. ... lalu baris baru untuk poin berikutnya.</p>' : "";
            return markdownField(field, value, {hint});
        }
        if (markdownFields.has(field)) {
            return markdownField(field, value);
        }
        const type = field === "password" ? "password" : field.toLowerCase().includes("date") || field === "publishedAt" ? "date" : "text";
        return `<div class="field"><label>${fieldLabel(field)}</label><input type="${type}" name="${field}" value="${value}"></div>`;
    }).join("");
}

function splitLines(value) {
    return String(value ?? "")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
}

function managementEditor(data = {}) {
    const management = data.management || {};
    return `
    <section class="management-admin">
      <div class="toolbar">
        <div>
          <h2>Manajemen Sekolah</h2>
          <p>Konten ini ditampilkan pada modal akses cepat di beranda.</p>
        </div>
      </div>
      <div class="management-admin-grid">
        ${managementEditorBlueprint.map((item) => {
        const current = management[item.key] || {};
        const lead = esc(current.lead || item.defaultLead);
        const points = esc(Array.isArray(current.points) ? current.points.join("\n") : String(current.points || item.defaultPoints.join("\n")));
        const resources = esc(Array.isArray(current.resources) ? current.resources.map((resource) => `${resource.label || ""} | ${resource.type || "link"} | ${resource.url || ""}`).join("\n") : String(current.resources || ""));
        return `
            <article class="management-admin-card">
              <h3>${esc(item.label)}</h3>
              ${markdownField(`management_${item.key}_lead`, lead, {rows: 5, label: "Ringkasan"})}
              <div class="field">
                <label>Poin detail per baris</label>
                <textarea name="management_${item.key}_points">${points}</textarea>
              </div>
              <div class="field">
                <label>Berkas / tautan per baris</label>
                <textarea name="management_${item.key}_resources" placeholder="Judul | file/link | https://...">${resources}</textarea>
                <p class="hint">Format: label | file/link | URL. Baris tipe <strong>file</strong> akan tampil sebagai unduhan, <strong>link</strong> akan buka situs eksternal.</p>
              </div>
            </article>`;
    }).join("")}
      </div>
    </section>`;
}

function identityEditor(data = {}) {
    const identity = data.identity || {};
    return `
    <section class="management-admin">
      <div class="toolbar">
        <div>
          <h2>Identitas Kepala Sekolah dan Komite</h2>
          <p>Konten ini tampil pada halaman profil sekolah.</p>
        </div>
      </div>
      <div class="management-admin-grid">
        ${identityEditorBlueprint.map((block) => `
          <article class="management-admin-card">
            <h3>${esc(block.title)}</h3>
            ${block.fields.map(([name, label, type, fallback]) => {
        const value = esc(String(identity[name] ?? fallback ?? ""));
        if (type === "textarea") {
            return `<div class="field"><label>${esc(label)}</label><textarea name="${name}">${value}</textarea></div>`;
        }
        return `<div class="field"><label>${esc(label)}</label><input name="${name}" value="${value}"></div>`;
    }).join("")}
          </article>`).join("")}
      </div>
    </section>`;
}

function formerPrincipalsEditor(data = {}) {
    const principals = sanitizeFormerPrincipals(data.formerPrincipals);
    return `
    <section class="management-admin">
      <div class="toolbar">
        <div>
          <h2>Mantan Kepala Sekolah</h2>
          <p>Kelola 6 foto dan nama yang tampil pada halaman profil sekolah.</p>
        </div>
      </div>
      <div class="management-admin-grid">
        ${principals.map((item, index) => `
          <article class="management-admin-card">
            <h3>Mantan Kepala Sekolah ${index + 1}</h3>
            <div class="field">
              <label>Urutan Tampil</label>
              <input type="number" min="1" max="${formerPrincipalSlots}" name="formerPrincipal_${index}_order" value="${esc(item.order)}" placeholder="${index + 1}">
            </div>
            <div class="field">
              <label>Nama</label>
              <input name="formerPrincipal_${index}_name" value="${esc(item.name)}" placeholder="Nama lengkap">
            </div>
            <div class="field">
              <label>Periode Jabatan</label>
              <input name="formerPrincipal_${index}_period" value="${esc(item.period)}" placeholder="Contoh: 2018 - 2022">
            </div>
            <div class="field">
              <label>URL Foto</label>
              <input name="formerPrincipal_${index}_photoUrl" value="${esc(item.photoUrl)}" placeholder="https://...">
            </div>
          </article>`).join("")}
      </div>
    </section>`;
}

function buildIdentityPayload(form) {
    return Object.fromEntries(identityEditorBlueprint.flatMap((block) => block.fields.map(([name]) => [name, String(form.querySelector(`[name="${name}"]`)?.value || "").trim()])));
}

function buildFormerPrincipalsPayload(form) {
    return sanitizeFormerPrincipals(Array.from({length: formerPrincipalSlots}, (_, index) => ({
        order: Number(form.querySelector(`[name="formerPrincipal_${index}_order"]`)?.value || index + 1),
        name: String(form.querySelector(`[name="formerPrincipal_${index}_name"]`)?.value || "").trim(),
        period: String(form.querySelector(`[name="formerPrincipal_${index}_period"]`)?.value || "").trim(),
        photoUrl: String(form.querySelector(`[name="formerPrincipal_${index}_photoUrl"]`)?.value || "").trim()
    })))
        .filter((item) => item.name || item.period || item.photoUrl)
        .sort((a, b) => a.order - b.order);
}

function splitManagementResources(value) {
    return String(value ?? "")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
            const [label = "", type = "", url = ""] = line.split("|").map((part) => part.trim());
            if (!label || !url) return null;
            return {
                label,
                type: /^(file|berkas|download)$/i.test(type) ? "file" : "link",
                url
            };
        })
        .filter(Boolean);
}

function buildManagementPayload(form) {
    return Object.fromEntries(managementEditorBlueprint.map((item) => {
        const lead = String(form.querySelector(`[name="management_${item.key}_lead"]`)?.value || "").trim();
        const points = splitLines(form.querySelector(`[name="management_${item.key}_points"]`)?.value || "");
        const resources = splitManagementResources(form.querySelector(`[name="management_${item.key}_resources"]`)?.value || "");
        return [item.key, {lead, points, resources}];
    }));
}

function quickLinksEditor(data = {}) {
    const links = Array.isArray(data.quickLinks) && data.quickLinks.length
        ? data.quickLinks
        : [
            {label: "E-raport", url: "#", icon: "report", tone: "aqua"},
            {label: "Bursa Kerja Khusus (BKK)", url: "#", icon: "briefcase", tone: "violet"},
            {label: "SAKA", url: "#", icon: "shield", tone: "gold"}
        ];
    return `
    <section class="management-admin">
      <div class="toolbar">
        <div>
          <h2>Layanan Sekolah</h2>
          <p>Kelola kartu akses cepat yang tampil di beranda.</p>
        </div>
        <button class="btn secondary" type="button" id="add-quick-link">Tambah Layanan</button>
      </div>
      <div class="management-admin-grid" id="quick-links-list">
        ${links.map((item, index) => quickLinkCard(item, index)).join("")}
      </div>
      <p class="hint">Setiap layanan berisi judul, tautan, ikon, dan warna kartu.</p>
    </section>`;
}

function quickLinkCard(item = {}, index = 0) {
    const icon = quickLinkIconOptions.includes(String(item.icon || "").trim()) ? String(item.icon).trim() : "link";
    const tone = quickLinkToneOptions.includes(String(item.tone || "").trim()) ? String(item.tone).trim() : "aqua";
    return `
    <article class="management-admin-card quick-link-card" data-quick-link-item>
      <div class="toolbar compact-toolbar">
        <h3>Layanan ${index + 1}</h3>
        <button class="btn danger" type="button" data-remove-quick-link>Hapus</button>
      </div>
      <div class="field">
        <label>Judul</label>
        <input name="quickLink_label" value="${esc(item.label || "")}" placeholder="Contoh: E-raport">
      </div>
      <div class="field">
        <label>Tautan</label>
        <input name="quickLink_url" value="${esc(item.url || "")}" placeholder="https://... atau /halaman-internal">
      </div>
      <div class="field">
        <label>Ikon</label>
        <select name="quickLink_icon">
          ${quickLinkIconOptions.map((option) => `<option value="${option}" ${icon === option ? "selected" : ""}>${fieldLabel(option)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label>Warna Kartu</label>
        <select name="quickLink_tone">
          ${quickLinkToneOptions.map((option) => `<option value="${option}" ${tone === option ? "selected" : ""}>${fieldLabel(option)}</option>`).join("")}
        </select>
      </div>
    </article>`;
}

function collectQuickLinks(form) {
    return [...form.querySelectorAll("[data-quick-link-item]")].map((card) => ({
        label: String(card.querySelector('[name="quickLink_label"]')?.value || "").trim(),
        url: String(card.querySelector('[name="quickLink_url"]')?.value || "").trim(),
        icon: String(card.querySelector('[name="quickLink_icon"]')?.value || "link").trim(),
        tone: String(card.querySelector('[name="quickLink_tone"]')?.value || "aqua").trim()
    })).filter((item) => item.label && item.url);
}

function bindQuickLinkEditor(container) {
    const list = container.querySelector("#quick-links-list");
    const addButton = container.querySelector("#add-quick-link");
    if (!list || !addButton) return;

    const bindRemoveButtons = () => {
        list.querySelectorAll("[data-remove-quick-link]").forEach((button) => {
            button.onclick = () => {
                const cards = list.querySelectorAll("[data-quick-link-item]");
                if (cards.length <= 1) {
                    notify("Minimal sisakan satu layanan sekolah.", "warning");
                    return;
                }
                button.closest("[data-quick-link-item]")?.remove();
            };
        });
    };

    addButton.addEventListener("click", () => {
        list.insertAdjacentHTML("beforeend", quickLinkCard({}, list.querySelectorAll("[data-quick-link-item]").length));
        bindRemoveButtons();
    });

    bindRemoveButtons();
}

function loginView() {
    const oauthMessages = {
        not_configured: "Google OAuth belum dikonfigurasi.",
        invalid_state: "Sesi login Google tidak valid. Coba lagi.",
        missing_code: "Kode login Google tidak diterima.",
        token_failed: "Gagal menukar kode Google.",
        token_missing: "Token Google tidak diterima.",
        userinfo_failed: "Gagal mengambil profil Google.",
        email_unverified: "Email Google belum terverifikasi.",
        user_not_allowed: "Email Google belum terdaftar sebagai admin/editor.",
        failed: "Login Google gagal."
    };
    const oauthError = new URLSearchParams(location.search).get("oauth");
    root.innerHTML = `
    <main class="login-screen">
      <section class="login-card form">
        <div class="brand"><img class="brand-mark brand-logo" src="/Logo_SMKNPasirian.png" alt="Logo SMK Negeri Pasirian"><span>Admin Sekolah</span></div>
        ${oauthError ? `<p class="login-alert">${esc(oauthMessages[oauthError] || "Login Google gagal.")}</p>` : ""}
        <p class="muted">Login admin hanya menggunakan akun Google yang sudah terdaftar sebagai Admin atau Editor.</p>
        <a class="btn google-login-btn" href="/api/auth/google?context=admin">Masuk dengan Google</a>
      </section>
    </main>`;
}

function canAccessAdminPage(page, type) {
    if (type === "theme" || page === "logout" || page === "overview") return true;
    if (!currentAdminUser || currentAdminUser.role === "admin") return true;
    if (page === "users" || page === "editorAccess") return false;
    return Array.isArray(currentAdminUser.permissions) && currentAdminUser.permissions.includes(page);
}

function adminMenu() {
    return adminMenuGroups.map((group) => {
        const items = group.items.filter(([page, _label, type]) => canAccessAdminPage(page, type));
        if (!items.length) return "";
        return `
    <div class="menu-group">
      <p class="menu-group-title">${esc(group.title)}</p>
      ${items.map(([page, label, type]) => {
            const attr = type === "theme" ? "data-theme-toggle" : `data-page="${page}"`;
            const badge = page === "messages" || page === "testimonials" || page === "complaints" ? `<span class="menu-badge" data-menu-badge="${page}" hidden><i></i><b>0</b></span>` : "";
            return `<button ${attr} type="button"><span>${esc(label)}</span>${badge}</button>`;
        }).join("")}
    </div>`;
    }).join("");
}

async function updateMenuBadges() {
    try {
        const stats = await api("/api/stats");
        const badges = {
            messages: Number(stats.newMessages || 0),
            complaints: Number(stats.newComplaints || 0),
            testimonials: Number(stats.pendingTestimonials || 0),
            comments: Number(stats.pendingComments || 0)
        };
        Object.entries(badges).forEach(([key, value]) => {
            const badge = document.querySelector(`[data-menu-badge="${key}"]`);
            if (!badge) return;
            badge.hidden = value < 1;
            const number = badge.querySelector("b");
            if (number) number.textContent = String(value);
        });
    } catch {
        // Badge counts are secondary; keep dashboard usable if stats fail.
    }
}

function editorPrimaryAddPage() {
    const candidates = [
        ["articles", "Tulis Berita"],
        ["announcements", "Tambah Pengumuman"],
        ["studentAnnouncements", "Tambah Pengumuman Siswa"],
        ["agendas", "Tambah Agenda"],
        ["galleries", "Tambah Galeri"],
        ["banners", "Tambah Banner"]
    ];
    return candidates.find(([page]) => canAccessAdminPage(page)) || null;
}

function editorMobileNav() {
    if (currentAdminUser?.role !== "editor") return "";
    const add = editorPrimaryAddPage();
    const contentPage = ["articles", "announcements", "agendas", "galleries", "studentAnnouncements", "majors"]
        .find((page) => canAccessAdminPage(page)) || "overview";
    const icon = (paths) => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
    return `<nav class="editor-mobile-nav" aria-label="Navigasi editor">
    <button type="button" data-mobile-nav="overview">${icon('<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10.5V20h5v-6h4v6h5v-9.5"/>')}<span>Beranda</span></button>
    <button type="button" data-mobile-nav="${contentPage}">${icon('<path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h6"/>')}<span>Konten</span></button>
    ${add ? `<button type="button" class="editor-mobile-add" data-mobile-add="${add[0]}" aria-label="${esc(add[1])}"><span aria-hidden="true">+</span></button>` : ""}
    <button type="button" data-mobile-attention>${icon('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>')}<span>Perhatian</span></button>
    <button type="button" data-mobile-menu>${icon('<path d="M4 7h16M4 12h16M4 17h16"/>')}<span>Menu</span></button>
  </nav>`;
}

function setupEditorMobileNav() {
    document.querySelectorAll("[data-mobile-nav]").forEach((button) => {
        button.addEventListener("click", async () => {
            active = button.dataset.mobileNav;
            await renderPage(active);
            closeAdminDrawer();
            window.scrollTo({top: 0});
        });
    });
    document.querySelector("[data-mobile-add]")?.addEventListener("click", (event) => {
        gotoAdminAdd(event.currentTarget.dataset.mobileAdd);
    });
    document.querySelector("[data-mobile-attention]")?.addEventListener("click", async () => {
        active = "overview";
        await renderPage("overview");
        document.querySelector(".editor-attention")?.scrollIntoView({behavior: "smooth", block: "start"});
    });
    document.querySelector("[data-mobile-menu]")?.addEventListener("click", openAdminDrawer);
}

async function dashboardView() {
    try {
        currentAdminUser = await api("/api/auth/me");
    } catch {
        loginView();
        return;
    }
    root.innerHTML = `
    <div class="admin-layout">
      <div class="admin-backdrop" data-admin-drawer-close hidden></div>
      <aside class="sidebar" id="admin-sidebar" aria-hidden="true">
        <div class="brand"><img class="brand-mark brand-logo" src="/Logo_SMKNPasirian.png" alt="Logo SMK Negeri Pasirian"><span>Dashboard</span></div>
        <nav class="menu">
          ${adminMenu()}
        </nav>
      </aside>
      <main class="main">
        <header class="admin-topbar">
          <button class="hamburger-btn" type="button" data-admin-drawer-toggle aria-label="Buka menu admin" aria-expanded="false">
            <span></span><span></span><span></span>
          </button>
          <div>
            <strong>Dashboard Admin</strong>
            <span>${currentAdminUser.role === "editor" ? `Editor${editorGroupLabels[currentAdminUser.editorGroup] ? ` ${editorGroupLabels[currentAdminUser.editorGroup]}` : ""} - akses terbatas` : "Admin - akses penuh"}</span>
          </div>
        </header>
        <section id="main"></section>
      </main>
      ${editorMobileNav()}
    </div>
    <div class="modal" id="modal"><div class="modal-box" id="modal-box"></div></div>`;
    setupAdminDrawer();
    setupEditorMobileNav();
    document.querySelectorAll(".menu button").forEach((button) => {
        button.addEventListener("click", async () => {
            if (button.dataset.themeToggle !== undefined) {
                toggleTheme();
                return;
            }
            const page = button.dataset.page;
            if (page === "logout") {
                await api("/api/auth/logout", {method: "POST"});
                location.href = "/admin/login";
                return;
            }
            active = page;
            await renderPage(page);
            closeAdminDrawer();
        });
    });
    applyTheme(document.documentElement.dataset.theme || getPreferredTheme());
    setupAdminActions();
    await renderPage("overview");
    await updateMenuBadges();
}

function openAdminDrawer() {
    if (window.matchMedia("(min-width: 861px)").matches) return;
    const sidebar = document.querySelector("#admin-sidebar");
    const backdrop = document.querySelector("[data-admin-drawer-close]");
    const toggle = document.querySelector("[data-admin-drawer-toggle]");
    if (!sidebar || !backdrop || !toggle) return;
    backdrop.hidden = false;
    requestAnimationFrame(() => {
        sidebar.classList.add("open");
        backdrop.classList.add("open");
        sidebar.setAttribute("aria-hidden", "false");
        toggle.setAttribute("aria-expanded", "true");
    });
}

function closeAdminDrawer() {
    if (window.matchMedia("(min-width: 861px)").matches) return;
    const sidebar = document.querySelector("#admin-sidebar");
    const backdrop = document.querySelector("[data-admin-drawer-close]");
    const toggle = document.querySelector("[data-admin-drawer-toggle]");
    if (!sidebar || !backdrop || !toggle) return;
    sidebar.classList.remove("open");
    backdrop.classList.remove("open");
    sidebar.setAttribute("aria-hidden", "true");
    toggle.setAttribute("aria-expanded", "false");
    setTimeout(() => {
        if (!backdrop.classList.contains("open")) backdrop.hidden = true;
    }, 260);
}

function setupAdminDrawer() {
    const toggle = document.querySelector("[data-admin-drawer-toggle]");
    const backdrop = document.querySelector("[data-admin-drawer-close]");
    toggle?.addEventListener("click", () => {
        const sidebar = document.querySelector("#admin-sidebar");
        if (sidebar?.classList.contains("open")) closeAdminDrawer();
        else openAdminDrawer();
    });
    backdrop?.addEventListener("click", closeAdminDrawer);
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeAdminDrawer();
    });
}

function setActive(page) {
    document.querySelectorAll(".menu button").forEach((button) => button.classList.toggle("active", button.dataset.page === page));
    document.querySelectorAll("[data-mobile-nav]").forEach((button) => button.classList.toggle("active", button.dataset.mobileNav === page));
}

async function renderPage(page) {
    if (!canAccessAdminPage(page)) {
        notify("Akses editor tidak diizinkan untuk fitur ini.", "error");
        page = "overview";
    }
    setActive(page);
    if (page === "overview") return overview();
    if (page === "profile") return profileAdminPage();
    if (page === "settings") return settingsAdminPage();
    if (page === "editorAccess") return editorAccessPage();
    if (page === "upload") return uploadPage();
    return resourcePage(page);
}

async function overview() {
    const stats = await api("/api/stats");
    const statPermissionKey = {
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
    const visibleStats = Object.entries(stats).filter(([key]) => (
        currentAdminUser?.role === "admin" ||
        key === "storageMode" ||
        currentAdminUser?.permissions?.includes(statPermissionKey[key] || key)
    ));
    const shortcuts = [
        ["articles", "Tulis Berita"],
        ["announcements", "Tambah Pengumuman"],
        ["agendas", "Tambah Agenda"],
        ["galleries", "Tambah Galeri"],
        ["banners", "Tambah Banner"]
    ].filter(([page]) => canAccessAdminPage(page));
    const me = currentAdminUser || {};
    const myGroupLabel = me.role === "editor" ? editorGroupLabels[me.editorGroup] : "";
    const greeting = me.name
        ? `Selamat datang, ${esc(me.name)}${myGroupLabel ? ` — ${esc(myGroupLabel)}` : ""}.`
        : "Ringkasan konten website sekolah.";
    const isEditor = me.role === "editor";
    const hour = new Date().getHours();
    const dayGreeting = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 19 ? "Selamat sore" : "Selamat malam";
    const initials = String(me.name || "E").trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
    const editorHead = isEditor ? `
    <div class="editor-home-head">
      <div>
        <p>${dayGreeting}</p>
        <h1>Halo, ${esc(me.name || "Editor")}</h1>
        <span>${esc(myGroupLabel || "Editor")} · SMK Negeri Pasirian</span>
      </div>
      <div class="editor-avatar" aria-hidden="true">${esc(initials)}</div>
    </div>` : "";
    document.querySelector("#main").innerHTML = `
    ${editorHead}
    <div class="toolbar ${isEditor ? "editor-home-toolbar" : ""}"><div><h1>Dashboard</h1><p>${greeting}</p></div><a class="btn secondary" href="/" target="_blank">Lihat Website</a></div>
    <div class="grid four ${isEditor ? "editor-stat-grid" : ""}">
      ${visibleStats.map(([key, value]) => `<div class="card"><h3>${esc(value)}</h3><p>${esc(statsLabels[key] || resources[key]?.title || key)}</p></div>`).join("")}
    </div>
    <div class="card attention-card ${isEditor ? "editor-attention" : ""}">
      <h2>Perlu Perhatian</h2>
      <div data-attention-list><p class="hint">Memeriksa kondisi website…</p></div>
    </div>
    <div data-dashboard-blocks class="${isEditor ? "editor-blocks" : ""}"></div>
    ${shortcuts.length ? `<div class="shortcut-row ${isEditor ? "editor-shortcuts" : ""}">${shortcuts.map(([page, label]) => `<button class="btn ghost" type="button" data-shortcut-add="${page}">${label}</button>`).join("")}</div>` : ""}`;
    document.querySelectorAll("[data-shortcut-add]").forEach((btn) =>
        btn.addEventListener("click", () => gotoAdminAdd(btn.dataset.shortcutAdd)));
    await updateMenuBadges();
    const attention = await adminAttentionItems(stats);
    const list = document.querySelector("[data-attention-list]");
    if (list) {
        list.innerHTML = attention.length
            ? `<ul class="attention-list">${attention.map((item) => `<li><span>${esc(item.text)}</span><button class="btn ghost" type="button" data-attention-page="${item.page}">${esc(item.cta)}</button></li>`).join("")}</ul>`
            : '<p class="hint">Semua beres — tidak ada yang menunggu perhatian.</p>';
        list.querySelectorAll("[data-attention-page]").forEach((btn) =>
            btn.addEventListener("click", () => gotoAdminPage(btn.dataset.attentionPage)));
    }
    const blocksEl = document.querySelector("[data-dashboard-blocks]");
    if (blocksEl) {
        blocksEl.innerHTML = await dashboardBlocks(stats);
        blocksEl.querySelectorAll("[data-dash-page]").forEach((btn) =>
            btn.addEventListener("click", () => gotoAdminPage(btn.dataset.dashPage)));
        blocksEl.querySelectorAll("[data-dash-edit]").forEach((btn) =>
            btn.addEventListener("click", () => gotoAdminEdit(btn.dataset.dashEdit, Number(btn.dataset.dashId))));
    }
}

// --- Blok-blok dashboard per kelompok editor (Tahap 1) ---
// Satu kerangka untuk semua peran; blok yang tampil mengikuti kelompok
// pengguna DAN izin fiturnya. Admin melihat semua blok.

function dashBlock(title, rowsHtml, emptyText) {
    return `
    <div class="card attention-card">
      <h2>${esc(title)}</h2>
      ${rowsHtml ? `<ul class="attention-list">${rowsHtml}</ul>` : `<p class="hint">${esc(emptyText || "")}</p>`}
    </div>`;
}

// text harus sudah di-escape pemanggil.
function dashRow(text, action) {
    const btn = action.editPage
        ? `<button class="btn ghost" type="button" data-dash-edit="${esc(action.editPage)}" data-dash-id="${esc(action.id)}">${esc(action.cta || "Edit")}</button>`
        : `<button class="btn ghost" type="button" data-dash-page="${esc(action.page)}">${esc(action.cta || "Buka")}</button>`;
    return `<li><span>${text}</span>${btn}</li>`;
}

async function dashboardBlocks(stats) {
    const me = currentAdminUser || {};
    const isAdmin = me.role === "admin";
    const isEditor = me.role === "editor";
    const group = me.editorGroup || "";
    const can = (page) => canAccessAdminPage(page);
    const inGroup = (key) => isAdmin || group === key;
    const blocks = [];
    const fetchList = async (path) => {
        try {
            const data = await api(path);
            return Array.isArray(data) ? data : [];
        } catch {
            return null;
        }
    };
    const titleOf = (row) => esc(row.title || row.name || "-");
    const fmtDate = (value) => {
        if (!value) return "";
        const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
        if (Number.isNaN(date.getTime())) return esc(value);
        return date.toLocaleDateString("id-ID", {day: "numeric", month: "short", year: "numeric"});
    };
    const parseDate = (value) => new Date(String(value || "").replace(" ", "T"));

    const albumBlock = async () => {
        if (!can("galleries")) return "";
        const galleries = await fetchList("/api/galleries");
        if (!galleries) return "";
        const rowsHtml = galleries.slice(0, 3).map((g) => dashRow(
            `${titleOf(g)}${g.showOnHome ? ' <span class="hint">tampil di beranda</span>' : ""}`,
            {editPage: "galleries", id: g.id, cta: "Buka"}
        )).join("");
        return dashBlock("Album Terbaru", rowsHtml, "Belum ada album galeri.");
    };
    const activeAnnouncementsBlock = async () => {
        if (!can("announcements")) return "";
        const list = await fetchList("/api/announcements");
        if (!list) return "";
        const rowsHtml = list.filter((a) => a.status === "active").slice(0, 5)
            .map((a) => dashRow(titleOf(a), {editPage: "announcements", id: a.id, cta: "Buka"})).join("");
        return dashBlock("Pengumuman Aktif", rowsHtml, "Tidak ada pengumuman aktif.");
    };
    const downloadsBlock = async () => {
        if (!can("downloads")) return "";
        const list = await fetchList("/api/downloads");
        if (!list) return "";
        const counts = new Map();
        list.forEach((d) => {
            const category = String(d.category || "Tanpa Kategori");
            counts.set(category, (counts.get(category) || 0) + 1);
        });
        const lines = [...counts.entries()].slice(0, 4).map(([category, total]) =>
            dashRow(`${esc(category)} <span class="hint">${total} dokumen</span>`, {page: "downloads", cta: "Buka"}));
        if (list.length) lines.push(dashRow(`Terbaru: ${titleOf(list[0])}`, {
            editPage: "downloads",
            id: list[0].id,
            cta: "Buka"
        }));
        return dashBlock("Dokumen Unduhan", lines.join(""), "Belum ada dokumen unduhan.");
    };
    const upcomingAgendasBlock = async (page, title, emptyText) => {
        if (!can(page)) return "";
        const list = await fetchList(resources[page].path);
        if (!list) return "";
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const rowsHtml = list
            .filter((a) => a.status === "scheduled" && parseDate(a.startDate) >= today)
            .sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)))
            .slice(0, 5)
            .map((a) => dashRow(
                `${titleOf(a)} <span class="hint">${esc(fmtDate(a.startDate))}${a.location ? ` · ${esc(a.location)}` : ""}</span>`,
                {editPage: page, id: a.id, cta: "Buka"}
            )).join("");
        return dashBlock(title, rowsHtml, emptyText);
    };

    // Blok universal editor: Draf Saya + Draf Kelompok Saya (artikel).
    if (isEditor && can("articles")) {
        const articles = await fetchList("/api/articles");
        if (articles) {
            const myName = String(me.name || "");
            const mine = articles
                .filter((a) => a.status === "draft" && myName && (a.authorName === myName || a.updatedBy === myName))
                .slice(0, 5);
            blocks.push(dashBlock("Draf Saya",
                mine.map((a) => dashRow(titleOf(a), {editPage: "articles", id: a.id, cta: "Edit"})).join(""),
                "Belum ada draf berita atas nama Anda."));
            if (group) {
                const directory = await fetchList("/api/editor-directory");
                if (directory) {
                    const groupOf = new Map(directory.map((u) => [String(u.name || ""), u.editorGroup || ""]));
                    const groupDrafts = articles.filter((a) => {
                        if (a.status !== "draft") return false;
                        const author = String(a.authorName || a.updatedBy || "");
                        return author && author !== myName && groupOf.get(author) === group;
                    }).slice(0, 5);
                    blocks.push(dashBlock("Draf Kelompok Saya",
                        groupDrafts.map((a) => dashRow(
                            `${titleOf(a)} <span class="hint">${esc(a.authorName || a.updatedBy || "")}</span>`,
                            {editPage: "articles", id: a.id, cta: "Edit"}
                        )).join(""),
                        "Tidak ada draf dari anggota kelompok Anda."));
                }
            }
        }
    }

    // Waka Humas (untuk admin: antrean terbit global).
    if (inGroup("humas")) {
        const queueResources = [
            ["articles", "Berita"], ["announcements", "Pengumuman"], ["agendas", "Agenda"],
            ["studentInfos", "Info Siswa"], ["studentAnnouncements", "Pengumuman Siswa"], ["studentAgendas", "Agenda Siswa"]
        ];
        if (queueResources.some(([page]) => can(page))) {
            const queue = [];
            for (const [page, label] of queueResources) {
                if (!can(page)) continue;
                const list = await fetchList(resources[page].path);
                if (!list) continue;
                list.filter((r) => r.status === "draft").forEach((r) => queue.push({
                    page, label, id: r.id,
                    title: r.title || r.name || "-",
                    author: r.authorName || r.updatedBy || "",
                    ts: String(r.createdAt || r.publishedAt || "")
                }));
            }
            queue.sort((a, b) => b.ts.localeCompare(a.ts) || b.id - a.id);
            blocks.push(dashBlock("Antrean Terbit",
                queue.slice(0, 10).map((q) => dashRow(
                    `${esc(q.title)} <span class="hint">${esc(q.label)}${q.author ? ` · ${esc(q.author)}` : ""}</span>`,
                    {editPage: q.page, id: q.id, cta: "Tinjau"}
                )).join(""),
                "Tidak ada draf menunggu diterbitkan."));
        }
        if (can("comments")) {
            const pending = Number(stats?.pendingComments || 0);
            const comments = await fetchList("/api/comments");
            const pendingList = comments ? comments.filter((cm) => cm.status === "pending").slice(0, 3) : [];
            blocks.push(dashBlock(`Moderasi Komentar${pending ? ` — ${pending} menunggu` : ""}`,
                pendingList.map((cm) => dashRow(
                    `${esc(cm.name || "Anonim")} <span class="hint">${esc(String(cm.body || "").slice(0, 90))}</span>`,
                    {page: "comments", cta: "Moderasi"}
                )).join(""),
                "Tidak ada komentar menunggu moderasi."));
        }
        const albums = await albumBlock();
        if (albums) blocks.push(albums);
    }

    // Waka Kurikulum.
    if (inGroup("kurikulum")) {
        if (can("agendas")) {
            const agendas = await fetchList("/api/agendas");
            if (agendas) {
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const limit = new Date(today);
                limit.setDate(limit.getDate() + 30);
                const upcoming = agendas
                    .filter((a) => a.status === "scheduled" && parseDate(a.startDate) >= today && parseDate(a.startDate) <= limit)
                    .sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)))
                    .slice(0, 5);
                blocks.push(dashBlock("Agenda 30 Hari ke Depan",
                    upcoming.map((a) => dashRow(
                        `${titleOf(a)} <span class="hint">${esc(fmtDate(a.startDate))}${a.location ? ` · ${esc(a.location)}` : ""}</span>`,
                        {editPage: "agendas", id: a.id, cta: "Buka"}
                    )).join(""),
                    "Tidak ada agenda terjadwal dalam 30 hari ke depan."));
            }
        }
        const announcements = await activeAnnouncementsBlock();
        if (announcements) blocks.push(announcements);
        const downloads = await downloadsBlock();
        if (downloads) blocks.push(downloads);
    }

    // Waka Kesiswaan.
    if (inGroup("kesiswaan")) {
        if (can("studentInfos")) {
            const list = await fetchList("/api/student-infos");
            if (list) {
                blocks.push(dashBlock("Info Siswa Terbaru",
                    list.filter((a) => a.status === "active").slice(0, 5)
                        .map((a) => dashRow(titleOf(a), {editPage: "studentInfos", id: a.id, cta: "Buka"})).join(""),
                    "Belum ada info siswa aktif."));
            }
        }
        const studentAgendas = await upcomingAgendasBlock("studentAgendas", "Agenda Siswa Terdekat", "Tidak ada agenda siswa terjadwal.");
        if (studentAgendas) blocks.push(studentAgendas);
        if (can("studentAnnouncements")) {
            const list = await fetchList("/api/student-announcements");
            if (list) {
                blocks.push(dashBlock("Pengumuman Siswa Aktif",
                    list.filter((a) => a.status === "active").slice(0, 5)
                        .map((a) => dashRow(titleOf(a), {
                            editPage: "studentAnnouncements",
                            id: a.id,
                            cta: "Buka"
                        })).join(""),
                    "Tidak ada pengumuman siswa aktif."));
            }
        }
    }

    // Waka Sarpras.
    if (inGroup("sarpras")) {
        if (can("facilities")) {
            const facilities = await fetchList("/api/facilities");
            if (facilities) {
                const incomplete = facilities.filter((f) => !String(f.imageUrl || "").trim() || !String(f.description || "").trim());
                blocks.push(dashBlock("Kelengkapan Fasilitas",
                    incomplete.slice(0, 8).map((f) => {
                        const missing = [
                            !String(f.imageUrl || "").trim() ? "belum ada foto" : "",
                            !String(f.description || "").trim() ? "belum ada deskripsi" : ""
                        ].filter(Boolean).join(", ");
                        return dashRow(`${titleOf(f)} <span class="hint">${esc(missing)}</span>`, {
                            editPage: "facilities",
                            id: f.id,
                            cta: "Lengkapi"
                        });
                    }).join(""),
                    "Semua fasilitas sudah memiliki foto dan deskripsi."));
            }
        }
        if (can("profile")) {
            blocks.push(dashBlock("Profil Sarana",
                dashRow("Bagian sarana &amp; prasarana pada Profil Sekolah", {
                    page: "profile",
                    cta: "Buka Profil"
                }), ""));
        }
    }

    // Ketua Konsentrasi Keahlian.
    if (inGroup("konsentrasi")) {
        const majorId = Number(me.majorId || 0);
        if (majorId > 0 && can("majors")) {
            try {
                const major = await api(`/api/majors/${majorId}`);
                if (major) {
                    const majorFields = [
                        ["description", "Deskripsi"], ["competencies", "Kompetensi"], ["careerProspects", "Prospek Karier"],
                        ["practiceFacilities", "Fasilitas Praktik"], ["productiveTeachers", "Guru Produktif"], ["achievements", "Prestasi"],
                        ["imageUrl", "Foto"], ["profileMarkdown", "Profil Markdown"]
                    ];
                    const missing = majorFields.filter(([key]) => !String(major[key] || "").trim());
                    const rowsHtml = [
                        dashRow(`<strong>${esc(major.name || "Jurusan Saya")}</strong> <span class="hint">${majorFields.length - missing.length} dari ${majorFields.length} isian terisi</span>`,
                            {editPage: "majors", id: major.id, cta: "Buka"}),
                        ...missing.map(([, label]) => dashRow(`${esc(label)} belum diisi`, {
                            editPage: "majors",
                            id: major.id,
                            cta: "Lengkapi"
                        }))
                    ].join("");
                    blocks.push(dashBlock("Kartu Jurusan Saya", rowsHtml, ""));
                }
            } catch { /* lewati bila gagal */
            }
        }
        // Album Terbaru untuk admin sudah tampil lewat blok Humas.
        if (!isAdmin) {
            const albums = await albumBlock();
            if (albums) blocks.push(albums);
        }
    }

    // Tata Usaha.
    if (inGroup("tu")) {
        if (can("teachers")) {
            const teachers = await fetchList("/api/teachers");
            if (teachers) {
                const noPhoto = teachers.filter((t) => {
                    const u = String(t.photoUrl || "");
                    return !u || u.includes("example.com");
                }).length;
                const withPhoto = teachers.length - noPhoto;
                blocks.push(dashBlock("Kelengkapan Guru & Tendik",
                    teachers.length
                        ? dashRow(`${withPhoto} dari ${teachers.length} guru &amp; tendik sudah berfoto asli${noPhoto ? ` <span class="hint">${noPhoto} belum berfoto asli</span>` : ""}`, {
                            page: "teachers",
                            cta: "Kelola"
                        })
                        : "",
                    "Belum ada data guru & tendik."));
            }
        }
        // Pengumuman Aktif + Dokumen Unduhan untuk admin sudah tampil lewat blok Kurikulum.
        if (!isAdmin) {
            const announcements = await activeAnnouncementsBlock();
            if (announcements) blocks.push(announcements);
            const downloads = await downloadsBlock();
            if (downloads) blocks.push(downloads);
        }
    }

    // Khusus admin: aktivitas editor terakhir pada berita.
    if (isAdmin && can("articles")) {
        const articles = await fetchList("/api/articles");
        if (articles) {
            blocks.push(dashBlock("Aktivitas Editor Terakhir",
                articles.filter((a) => String(a.updatedBy || "").trim()).slice(0, 5)
                    .map((a) => dashRow(`${titleOf(a)} <span class="hint">diubah oleh ${esc(a.updatedBy)}</span>`, {
                        editPage: "articles",
                        id: a.id,
                        cta: "Buka"
                    })).join(""),
                "Belum ada aktivitas editor pada berita."));
        }
    }

    return blocks.join("");
}

async function singleton(title, path, fields) {
    const data = await api(path);
    document.querySelector("#main").innerHTML = `
    <div class="toolbar"><div><h1>${title}</h1><p>Perbarui data utama website.</p></div></div>
    <form class="card form" id="single-form">
      ${formFields({fields}, data || {})}
      <button class="btn">Simpan</button>
    </form>`;
    document.querySelector("#single-form").addEventListener("submit", async (event) => {
        event.preventDefault();
        const body = formPayload(event.target, fields);
        await api(path, {method: "PUT", body: JSON.stringify(body)});
        notify("Data tersimpan.");
    });
    setupMarkdownEditors(document.querySelector("#single-form"));
}

function editorPermissionGroups() {
    const blocked = new Set(["overview", "editorAccess", "users", "theme", "logout"]);
    return adminMenuGroups.map((group) => ({
        title: group.title,
        items: group.items
            .filter(([page]) => !blocked.has(page))
            .flatMap(([page, label]) => {
                const entries = [[page, editorFeatureLabels[page] || label]];
                // "Item Galeri" tidak punya menu sendiri sehingga tidak pernah muncul
                // di daftar izin; sisipkan tepat sesudah "Galeri" agar bisa diatur
                // untuk cakupan Umum maupun tiap kelompok.
                if (page === "galleries") entries.push(["galleryItems", editorFeatureLabels.galleryItems || "Item Galeri"]);
                return entries;
            })
    })).filter((group) => group.items.length);
}

async function editorAccessPage() {
    const data = await api("/api/editor-permissions");
    const groups = Array.isArray(data.groups) && data.groups.length ? data.groups : editorGroups;
    const state = {
        permissions: [...(data.permissions || [])],
        groupPermissions: JSON.parse(JSON.stringify(data.groupPermissions || {}))
    };
    let scope = "";
    document.querySelector("#main").innerHTML = `
    <div class="toolbar"><div><h1>Akses Editor</h1><p>Pilih fitur admin yang dapat dibuka dan dikelola oleh user dengan role Editor.</p></div></div>
    <form class="card form" id="editor-access-form">
      <div class="field">
        <label>Cakupan Izin</label>
        <select id="editor-access-scope">
          <option value="">Umum (editor tanpa kelompok)</option>
          ${groups.map((group) => `<option value="${esc(group.key)}">${esc(group.label)}</option>`).join("")}
        </select>
        <p class="hint">Editor yang tergabung dalam kelompok memakai izin kelompoknya. Editor tanpa kelompok memakai izin umum.</p>
      </div>
      <div class="editor-access-grid" id="editor-access-grid"></div>
      <button class="btn">Simpan Akses Editor</button>
    </form>`;
    const form = document.querySelector("#editor-access-form");
    const grid = document.querySelector("#editor-access-grid");
    const scopeSelect = document.querySelector("#editor-access-scope");
    const readChecked = () => [...grid.querySelectorAll('input[name="permissions"]:checked')].map((input) => input.value);
    const stashScope = () => {
        if (scope === "") state.permissions = readChecked();
        else state.groupPermissions[scope] = readChecked();
    };
    const renderScope = () => {
        const selected = new Set(scope === "" ? state.permissions : state.groupPermissions[scope] || []);
        grid.innerHTML = editorPermissionGroups().map((group) => `
      <fieldset class="editor-access-group">
        <legend>${esc(group.title)}</legend>
        ${group.items.map(([key, label]) => `
          <label class="editor-access-option">
            <input type="checkbox" name="permissions" value="${esc(key)}" ${selected.has(key) ? "checked" : ""}>
            <span>${esc(label)}</span>
          </label>
        `).join("")}
      </fieldset>
    `).join("");
    };
    renderScope();
    scopeSelect.addEventListener("change", () => {
        stashScope();
        scope = scopeSelect.value;
        renderScope();
    });
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        stashScope();
        await api("/api/editor-permissions", {
            method: "PUT",
            body: JSON.stringify({permissions: state.permissions, groupPermissions: state.groupPermissions})
        });
        notify("Akses editor tersimpan.");
    });
}

function gotoAdminPage(page) {
    const button = document.querySelector(`.menu button[data-page="${page}"]`);
    if (button) {
        button.click();
        return;
    }
    active = page;
    renderPage(page);
}

async function gotoAdminAdd(page) {
    active = page;
    await renderPage(page);
    closeAdminDrawer();
    document.querySelector("#add")?.click();
}

async function gotoAdminEdit(page, id) {
    active = page;
    await renderPage(page);
    closeAdminDrawer();
    document.querySelector(`button[data-edit="${id}"]`)?.click();
}

function wizardize(form, steps) {
    if (!form || !steps.length) return;
    const panels = steps.map((step, index) => {
        const panel = document.createElement("section");
        panel.className = "wizard-panel";
        panel.hidden = index > 0;
        const heading = document.createElement("h2");
        heading.className = "wizard-panel-title";
        heading.textContent = step.title;
        panel.appendChild(heading);
        (step.fields || []).forEach((name) => {
            const field = form.querySelector(`[name="${name}"]`)?.closest(".field");
            if (field) panel.appendChild(field);
        });
        (step.blocks || []).forEach((title) => {
            const block = [...form.querySelectorAll("section.management-admin")]
                .find((el) => el.querySelector("h2")?.textContent.trim() === title);
            if (block) panel.appendChild(block);
        });
        return panel;
    });
    const stepper = document.createElement("ol");
    stepper.className = "wizard-steps";
    stepper.innerHTML = steps.map((step, index) =>
        `<li><button type="button" data-wizard-goto="${index}" ${index === 0 ? 'aria-current="step"' : ""}><span>${index + 1}</span>${esc(step.title)}</button></li>`
    ).join("");
    const nav = document.createElement("div");
    nav.className = "wizard-nav";
    nav.innerHTML = `
    <button class="btn ghost" type="button" data-wizard-prev disabled>Sebelumnya</button>
    <span class="wizard-progress" data-wizard-progress>Langkah 1 dari ${steps.length}</span>
    <button class="btn ghost" type="button" data-wizard-next>Lanjut</button>`;
    const submit = [...form.children].find((el) => el.tagName === "BUTTON");
    form.prepend(stepper);
    panels.forEach((panel) => form.appendChild(panel));
    form.appendChild(nav);
    if (submit) nav.appendChild(submit);
    let current = 0;
    const show = (index) => {
        current = Math.max(0, Math.min(index, steps.length - 1));
        panels.forEach((panel, i) => {
            panel.hidden = i !== current;
        });
        stepper.querySelectorAll("[data-wizard-goto]").forEach((btn, i) => {
            btn.toggleAttribute("aria-current", i === current);
            btn.classList.toggle("done", i < current);
        });
        nav.querySelector("[data-wizard-prev]").disabled = current === 0;
        nav.querySelector("[data-wizard-next]").disabled = current === steps.length - 1;
        nav.querySelector("[data-wizard-progress]").textContent = `Langkah ${current + 1} dari ${steps.length}`;
    };
    stepper.addEventListener("click", (event) => {
        const btn = event.target.closest("[data-wizard-goto]");
        if (btn) show(Number(btn.dataset.wizardGoto));
    });
    nav.querySelector("[data-wizard-prev]").addEventListener("click", () => show(current - 1));
    nav.querySelector("[data-wizard-next]").addEventListener("click", () => show(current + 1));
}

async function adminAttentionItems(stats) {
    const items = [];
    const can = (page) => canAccessAdminPage(page);
    if (stats) {
        if (can("messages") && Number(stats.newMessages || 0) > 0)
            items.push({text: `${stats.newMessages} pesan masuk belum dibaca.`, page: "messages", cta: "Buka Pesan"});
        if (can("complaints") && Number(stats.newComplaints || 0) > 0)
            items.push({
                text: `${stats.newComplaints} pengaduan baru menunggu ditinjau.`,
                page: "complaints",
                cta: "Buka Pengaduan"
            });
        if (can("testimonials") && Number(stats.pendingTestimonials || 0) > 0)
            items.push({
                text: `${stats.pendingTestimonials} testimoni menunggu persetujuan.`,
                page: "testimonials",
                cta: "Tinjau Testimoni"
            });
        if (can("comments") && Number(stats.pendingComments || 0) > 0)
            items.push({
                text: `${stats.pendingComments} komentar berita menunggu moderasi.`,
                page: "comments",
                cta: "Moderasi Komentar"
            });
        if (can("agendas") && Number(stats.pendingWorkshopSubmissions || 0) > 0)
            items.push({
                text: `${stats.pendingWorkshopSubmissions} tugas workshop menunggu persetujuan.`,
                page: "agendas",
                cta: "Buka Agenda"
            });
    }
    try {
        const isHumas = currentAdminUser?.role === "admin" || currentAdminUser?.editorGroup === "humas";
        if (isHumas && can("articles")) {
            const articles = await api("/api/articles");
            if (Array.isArray(articles)) {
                const cutoff = Date.now() - 3 * 24 * 60 * 60 * 1000;
                const stale = articles.filter((a) => {
                    if (a.status !== "draft" || !a.createdAt) return false;
                    const raw = String(a.createdAt).trim();
                    const normalized = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(raw) ? `${raw.replace(" ", "T")}Z` : raw;
                    const time = new Date(normalized).getTime();
                    return !Number.isNaN(time) && time < cutoff;
                }).length;
                if (stale) items.push({
                    text: `${stale} draf berita menunggu diterbitkan lebih dari 3 hari.`,
                    page: "articles",
                    cta: "Buka Berita"
                });
            }
        }
    } catch { /* lewati bila gagal */
    }
    try {
        const agendas = await api("/api/agendas");
        if (can("agendas") && Array.isArray(agendas)) {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const upcoming = agendas.filter((a) => a.status === "scheduled" && new Date(a.startDate) >= today).length;
            if (!upcoming) items.push({
                text: "Belum ada agenda mendatang — beranda menampilkan 0 Agenda Mendatang.",
                page: "agendas",
                cta: "Tambah Agenda"
            });
        }
    } catch { /* lewati bila gagal */
    }
    try {
        const settings = await api("/api/settings");
        if (can("settings") && settings && !String(settings.ppdbUrl || "").trim())
            items.push({
                text: "URL pendaftaran PPDB belum diisi — tombol Daftar PPDB Online belum tampil di website.",
                page: "settings",
                cta: "Isi di Pengaturan"
            });
    } catch { /* lewati bila gagal */
    }
    try {
        const teachers = await api("/api/teachers");
        if (can("teachers") && Array.isArray(teachers)) {
            const noPhoto = teachers.filter((t) => {
                const u = String(t.photoUrl || "");
                return !u || u.includes("example.com");
            }).length;
            if (noPhoto) items.push({
                text: `${noPhoto} dari ${teachers.length} guru & tendik belum memiliki foto asli.`,
                page: "teachers",
                cta: "Kelola Guru"
            });
        }
    } catch { /* lewati bila gagal */
    }
    try {
        const banners = await api("/api/banners");
        if (can("banners") && Array.isArray(banners)) {
            const empty = banners.filter((b) => b.isActive && !String(b.imageUrl || "").trim()).length;
            if (empty) items.push({
                text: `${empty} banner aktif belum memiliki gambar.`,
                page: "banners",
                cta: "Kelola Banner"
            });
        }
    } catch { /* lewati bila gagal */
    }
    return items;
}

async function settingsAdminPage() {
    const data = await api("/api/settings");
    document.querySelector("#main").innerHTML = `
    <div class="toolbar"><div><h1>Pengaturan Website</h1><p>Perbarui data utama website dan akses cepat beranda.</p></div></div>
    <form class="card form" id="single-form">
      ${formFields({fields: settingsFields}, data || {})}
      ${quickLinksEditor(data || {})}
      <button class="btn">Simpan</button>
    </form>`;
    const form = document.querySelector("#single-form");
    wizardize(form, [
        {
            title: "Umum",
            fields: ["schoolName", "tagline", "logoUrl", "faviconUrl", "themeColor", "metaDescription", "footerText"]
        },
        {title: "Kontak", fields: ["address", "email", "phone", "whatsapp"]},
        {title: "Tautan Layanan", fields: ["wordpressUrl", "ppdbUrl"]},
        {title: "Akses Cepat", blocks: ["Layanan Sekolah"]}
    ]);
    setupMarkdownEditors(form);
    bindQuickLinkEditor(form);
    wireKnownImageUploadFields(form, data || {});
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const body = formPayload(event.target, settingsFields);
        body.quickLinks = collectQuickLinks(event.target);
        await api("/api/settings", {method: "PUT", body: JSON.stringify(body)});
        notify("Data tersimpan.");
    });
}

async function profileAdminPage() {
    const data = await api("/api/profile");
    document.querySelector("#main").innerHTML = `
    <div class="toolbar"><div><h1>Profil Sekolah</h1><p>Perbarui data utama website.</p></div></div>
    <form class="card form" id="single-form">
      ${formFields({fields: profileFields}, data || {})}
      ${managementEditor(data || {})}
      ${identityEditor(data || {})}
      ${formerPrincipalsEditor(data || {})}
      <button class="btn">Simpan</button>
    </form>`;
    const form = document.querySelector("#single-form");
    wizardize(form, [
        {title: "Sejarah & Visi Misi", fields: ["history", "vision", "mission", "organization"]},
        {
            title: "Kepala Sekolah",
            fields: ["principalName", "principalGreeting", "principalPhotoUrl", "principalCtaLabel", "principalCtaUrl", "profileSummaryImageUrl"]
        },
        {
            title: "Identitas Resmi",
            fields: ["accreditation", "location"],
            blocks: ["Identitas Kepala Sekolah dan Komite"]
        },
        {title: "Struktur & Pimpinan", blocks: ["Manajemen Sekolah", "Mantan Kepala Sekolah"]}
    ]);
    setupMarkdownEditors(form);
    wireKnownImageUploadFields(form, data || {});
    sanitizeFormerPrincipals(data?.formerPrincipals).forEach((item, index) => {
        const input = form.querySelector(`input[name="formerPrincipal_${index}_photoUrl"]`);
        if (!input) return;
        wireImageUploadField({
            input,
            initialValue: item.photoUrl,
            title: `Upload foto mantan kepala sekolah ${index + 1}`,
            description: "Unggah foto lalu URL diisi otomatis.",
            successText: "Foto mantan kepala sekolah berhasil diupload."
        });
    });
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const body = formPayload(event.target, profileFields);
        body.management = buildManagementPayload(event.target);
        body.identity = buildIdentityPayload(event.target);
        body.formerPrincipals = buildFormerPrincipalsPayload(event.target);
        await api("/api/profile", {method: "PUT", body: JSON.stringify(body)});
        notify("Data tersimpan.");
    });
}

async function resourcePage(key) {
    const config = resources[key];
    rows = await api(config.path);
    let articleMajorNames = {};
    if (key === "articles") {
        try {
            const majorList = await api("/api/majors");
            if (Array.isArray(majorList)) {
                articleMajorNames = Object.fromEntries(majorList.map((major) => [Number(major.id), major.name]));
            }
        } catch {
            articleMajorNames = {};
        }
    }
    const filteredRows = key === "complaints"
        ? rows.filter((row) => complaintStatusFilter === "all" ? true : String(row.status || "") === complaintStatusFilter)
        : key === "articles"
            ? rows.filter((row) => articleRubricFilter === "all" ? true : String(row.rubric || "berita") === articleRubricFilter)
            : rows;
    const rowMarkup = (row) => {
        const canDelete = key !== "articles" || currentAdminUser?.role !== "editor" || row.authorName === currentAdminUser?.name;
        const title = key === "users"
            ? row.name || row.username || "-"
            : row.name || row.title || row.participantName || row.username || row.subject || "-";
        const info = String(row.description || row.content || row.body || row.schoolName || row.position || row.category || row.email || row.status || "").slice(0, 120);
        return `
          <tr data-resource-row data-search="${esc([row.name, row.position, row.subject, row.expertise, row.status, row.email, row.whatsapp, row.districtName, row.villageName].filter(Boolean).join(" ").toLowerCase())}">
            <td>${row.id}</td>
            <td>${esc(title)}${key === "articles" && String(row.rubric || "") === "serambi" ? ' <span class="badge">Serambi</span>' : ""}${key === "articles" && articleMajorNames[Number(row.majorId || 0)] ? ` <span class="badge">${esc(articleMajorNames[Number(row.majorId || 0)])}</span>` : ""}</td>
            ${key === "users" ? `<td>${esc(row.email || "-")}</td><td><span class="badge">${esc(userRoleLabel(row))}</span></td>` : `<td>${esc(info)}</td>`}
            ${key === "complaints" ? `<td>${esc(formatComplaintDate(row.createdAt))}</td>` : ""}
            <td>
              ${key === "complaints" ? `<button class="btn ghost" type="button" data-view="${row.id}">Pratinjau</button>` : ""}
              ${key === "testimonials" ? `<button class="btn ghost" type="button" data-view="${row.id}">View</button>` : ""}
              ${(key === "testimonials" || key === "comments") && row.status !== "approved" ? `<button class="btn" type="button" data-approve="${row.id}">Approve</button>` : ""}
              ${key === "messages" && row.status === "new" ? `<button class="btn" type="button" data-read="${row.id}">Tandai Dibaca</button>` : ""}
              ${key === "users" ? `<button class="btn ghost" type="button" data-view="${row.id}">Detail</button>` : ""}
              ${key === "agendas" && row.workshopEnabled ? `<button class="btn ghost" type="button" data-workshop="${row.id}">Workshop</button>` : ""}
              <button class="btn ghost" type="button" data-edit="${row.id}">Edit</button>
              ${canDelete ? `<button class="btn danger" type="button" data-delete="${row.id}">Hapus</button>` : ""}
            </td>
          </tr>`;
    };
    document.querySelector("#main").innerHTML = `
    <div class="toolbar">
      <div><h1>${config.title}</h1><p>Kelola data ${config.title.toLowerCase()}.</p></div>
      <div class="toolbar-actions">
        ${key === "teachers" ? '<button class="btn ghost" id="open-template-sheet">Template Google Sheets</button><button class="btn secondary" id="import-sheet">Import Google Sheets</button>' : ""}
        ${key === "articles" ? `<select id="article-rubric-filter" class="admin-filter"><option value="all" ${articleRubricFilter === "all" ? "selected" : ""}>Semua Rubrik</option><option value="berita" ${articleRubricFilter === "berita" ? "selected" : ""}>Berita</option><option value="serambi" ${articleRubricFilter === "serambi" ? "selected" : ""}>Serambi Guru</option></select>` : ""}
        ${key === "complaints" ? `<select id="complaint-status-filter" class="admin-filter"><option value="all" ${complaintStatusFilter === "all" ? "selected" : ""}>Semua Status</option><option value="new" ${complaintStatusFilter === "new" ? "selected" : ""}>Baru</option><option value="reviewed" ${complaintStatusFilter === "reviewed" ? "selected" : ""}>Ditinjau</option><option value="resolved" ${complaintStatusFilter === "resolved" ? "selected" : ""}>Selesai</option></select>` : ""}
        ${key === "agendaRegistrations" ? '<button class="btn ghost" type="button" data-export-registrations>Unduh CSV</button>' : ""}
        <button class="btn" id="add">Tambah</button>
      </div>
    </div>
    ${key === "teachers" ? `
      <div class="admin-search-panel">
        <label class="admin-search" for="teacher-search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
          <input id="teacher-search" type="search" value="${esc(teacherSearchQuery)}" placeholder="Cari nama, jabatan, mata pelajaran, bidang, atau status..." autocomplete="off">
        </label>
        <span id="teacher-search-count">${filteredRows.length} data</span>
      </div>` : ""}
    ${key === "users" ? `
      <div class="admin-search-panel">
        <label class="admin-search" for="user-search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
          <input id="user-search" type="search" value="${esc(userSearchQuery)}" placeholder="Cari nama atau email…" autocomplete="off">
        </label>
        <select id="user-role-filter" class="admin-filter" aria-label="Saring berdasarkan peran">
          <option value="" ${userRoleFilter === "" ? "selected" : ""}>Semua Peran</option>
          <option value="admin" ${userRoleFilter === "admin" ? "selected" : ""}>Admin</option>
          <option value="editor" ${userRoleFilter === "editor" ? "selected" : ""}>Editor</option>
          <option value="user" ${userRoleFilter === "user" ? "selected" : ""}>User Publik</option>
        </select>
        <span id="user-search-count"></span>
      </div>` : ""}
    <div class="table-wrap">
      <table>
        <thead><tr><th>ID</th>${key === "users" ? "<th>Nama</th><th>Email</th><th>Peran</th>" : `<th>Judul/Nama</th><th>Info</th>${key === "complaints" ? "<th>Tanggal</th>" : ""}`}<th>Aksi</th></tr></thead>
        <tbody${key === "users" ? ' id="user-table-body"' : ""}>${filteredRows.map(rowMarkup).join("")}${filteredRows.length
        ? key === "teachers" ? '<tr data-search-empty hidden><td colspan="4" class="empty">Data Guru & Tendik tidak ditemukan.</td></tr>' : ""
        : `<tr><td colspan="${key === "complaints" || key === "users" ? 5 : 4}" class="empty">Belum ada data.</td></tr>`}</tbody>
      </table>
    </div>`;
    if (key === "teachers") {
        document.querySelector("#open-template-sheet").addEventListener("click", () => openTeacherTemplate());
        document.querySelector("#import-sheet").addEventListener("click", () => openTeacherImport());
        const searchInput = document.querySelector("#teacher-search");
        const searchCount = document.querySelector("#teacher-search-count");
        const applyTeacherSearch = () => {
            teacherSearchQuery = String(searchInput?.value || "").trim().toLowerCase();
            let visible = 0;
            document.querySelectorAll("[data-resource-row]").forEach((row) => {
                const matches = !teacherSearchQuery || String(row.dataset.search || "").includes(teacherSearchQuery);
                row.hidden = !matches;
                if (matches) visible += 1;
            });
            const emptyRow = document.querySelector("[data-search-empty]");
            if (emptyRow) emptyRow.hidden = visible !== 0;
            if (searchCount) searchCount.textContent = `${visible} dari ${rows.length} data`;
        };
        searchInput?.addEventListener("input", applyTeacherSearch);
        applyTeacherSearch();
    }
    if (key === "complaints") {
        document.querySelector("#complaint-status-filter")?.addEventListener("change", (event) => {
            complaintStatusFilter = String(event.target.value || "all");
            resourcePage("complaints");
        });
    }
    if (key === "articles") {
        document.querySelector("#article-rubric-filter")?.addEventListener("change", (event) => {
            articleRubricFilter = String(event.target.value || "all");
            resourcePage("articles");
        });
    }
    if (key === "users") {
        const searchInput = document.querySelector("#user-search");
        const roleSelect = document.querySelector("#user-role-filter");
        const searchCount = document.querySelector("#user-search-count");
        const tableBody = document.querySelector("#user-table-body");
        const applyUserFilter = () => {
            userSearchQuery = String(searchInput?.value || "").trim().toLowerCase();
            userRoleFilter = String(roleSelect?.value || "");
            const visibleRows = rows.filter((row) => {
                const matchesSearch = !userSearchQuery
                    || String(row.name || row.username || "").toLowerCase().includes(userSearchQuery)
                    || String(row.email || "").toLowerCase().includes(userSearchQuery);
                const matchesRole = !userRoleFilter || String(row.role || "") === userRoleFilter;
                return matchesSearch && matchesRole;
            });
            if (tableBody) {
                tableBody.innerHTML = visibleRows.length
                    ? visibleRows.map(rowMarkup).join("")
                    : `<tr><td colspan="5" class="empty">${rows.length ? "Tidak ada pengguna yang cocok dengan pencarian." : "Belum ada data."}</td></tr>`;
            }
            if (searchCount) searchCount.textContent = `Menampilkan ${visibleRows.length} dari ${rows.length} pengguna`;
        };
        searchInput?.addEventListener("input", applyUserFilter);
        roleSelect?.addEventListener("change", applyUserFilter);
        applyUserFilter();
    }
    await updateMenuBadges();
}

function setupAdminActions() {
    if (adminActionsBound) return;
    adminActionsBound = true;
    document.addEventListener("click", async (event) => {
        const exportButton = event.target instanceof Element ? event.target.closest("button[data-export-registrations]") : null;
        if (exportButton) {
            try {
                const res = await fetch("/api/agenda-registrations/export");
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const blob = await res.blob();
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = "pendaftar-agenda.csv";
                link.click();
                setTimeout(() => URL.revokeObjectURL(url), 4000);
                notify("CSV pendaftar berhasil diunduh.");
            } catch (error) {
                notify(error.message || "Gagal mengunduh CSV.", "error");
            }
            return;
        }
        const target = event.target instanceof Element ? event.target.closest("button[data-edit], button[data-view], button[data-approve], button[data-read], button[data-delete], button[data-workshop], #add") : null;
        if (!target) return;
        const key = active;
        const config = resources[key];
        if (!config) return;
        if (target.dataset.workshop) {
            openWorkshopAdmin(Number(target.dataset.workshop));
            return;
        }
        if (target.id === "add") {
            openForm(key);
            return;
        }
        if (target.dataset.edit) {
            openForm(key, rows.find((row) => row.id === Number(target.dataset.edit)));
            return;
        }
        if (target.dataset.view) {
            openDetail(key, rows.find((row) => row.id === Number(target.dataset.view)));
            return;
        }
        if (target.dataset.approve) {
            const item = rows.find((row) => row.id === Number(target.dataset.approve));
            if (!item) return;
            try {
                await api(`${config.path}/${target.dataset.approve}`, {
                    method: "PUT",
                    body: JSON.stringify({status: "approved"})
                });
                await resourcePage(key);
                await updateMenuBadges();
                notify(`${config.title} berhasil di-approve.`);
            } catch (error) {
                notify(error.message || "Gagal approve testimoni.", "error");
            }
            return;
        }
        if (target.dataset.read) {
            const item = rows.find((row) => row.id === Number(target.dataset.read));
            if (!item) return;
            try {
                await api(`${config.path}/${target.dataset.read}`, {
                    method: "PUT",
                    body: JSON.stringify({status: "read"})
                });
                await resourcePage(key);
                await updateMenuBadges();
                notify("Pesan ditandai sebagai dibaca.");
            } catch (error) {
                notify(error.message || "Gagal menandai pesan.", "error");
            }
            return;
        }
        if (target.dataset.delete) {
            const item = rows.find((row) => row.id === Number(target.dataset.delete));
            const itemName = item?.name || item?.title || item?.username || item?.subject || `ID ${target.dataset.delete}`;
            const confirmed = await confirmAction({
                title: `Hapus ${config.title}`,
                message: `Data "${itemName}" akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`,
                confirmLabel: "Hapus",
                danger: true
            });
            if (!confirmed) return;
            target.disabled = true;
            const originalText = target.textContent;
            target.textContent = "Menghapus...";
            try {
                await api(`${config.path}/${target.dataset.delete}`, {method: "DELETE"});
                await resourcePage(key);
                await updateMenuBadges();
                notify(`${config.title} berhasil dihapus.`);
            } catch (error) {
                target.disabled = false;
                target.textContent = originalText;
                notify(error.message || `${config.title} gagal dihapus.`, "error");
            }
        }
    });
}

function openTeacherImport() {
    const modal = document.querySelector("#modal");
    const box = document.querySelector("#modal-box");
    box.innerHTML = `
    <div class="toolbar"><h2>Import Guru & Tendik dari Google Sheets</h2><button class="btn ghost" id="close">Tutup</button></div>
    <form class="form" id="teacher-import-form">
      <div class="field">
        <label>URL Google Sheets</label>
        <input name="url" placeholder="https://docs.google.com/spreadsheets/d/..." required>
        <p class="hint">Gunakan sheet yang sudah dibuka publik atau URL ekspor CSV. Header kolom akan dipetakan otomatis.</p>
      </div>
      <div class="field">
        <label>Mode Import</label>
        <select name="mode">
          <option value="upsert">Tambah / perbarui data yang sudah ada</option>
          <option value="replace">Hapus semua lalu impor ulang</option>
        </select>
      </div>
      <button class="btn">Import</button>
    </form>`;
    modal.classList.add("open");
    document.querySelector("#close").addEventListener("click", () => modal.classList.remove("open"));
    document.querySelector("#teacher-import-form").addEventListener("submit", async (event) => {
        event.preventDefault();
        const body = Object.fromEntries(new FormData(event.target));
        try {
            const result = await api("/api/teachers/import/google-sheets", {
                method: "POST",
                body: JSON.stringify(body)
            });
            modal.classList.remove("open");
            await resourcePage("teachers");
            await updateMenuBadges();
            notify(`Import selesai: ${result.inserted} baru, ${result.updated} diperbarui.`);
        } catch (error) {
            notify(error.message || "Import Google Sheets gagal.", "error");
        }
    });
}

function openTeacherTemplate() {
    const modal = document.querySelector("#modal");
    const box = document.querySelector("#modal-box");
    box.innerHTML = `
    <div class="toolbar"><h2>Template Google Sheets Guru & Tendik</h2><button class="btn ghost" id="close">Tutup</button></div>
    <article class="detail-view">
      <p class="prose">Gunakan template ini agar format kolom sesuai dengan importer. Download CSV, upload ke Google Sheets, isi data, lalu gunakan URL sheet tersebut saat import.</p>
      <div class="detail-grid">
        <div><strong>Kolom Wajib</strong><p>Nama, Jabatan</p></div>
        <div><strong>Kolom Didukung</strong><p>Mapel, Bidang Keahlian, Status, Photo URL</p></div>
        <div><strong>Status Valid</strong><p>active, inactive, nonaktif, pensiun</p></div>
        <div><strong>Photo URL</strong><p>Opsional. Isi URL foto guru jika tersedia.</p></div>
      </div>
      <div class="detail-message">
        <strong>Header Template</strong>
        <p>Nama | Jabatan | Mapel | Bidang Keahlian | Status | Photo URL</p>
      </div>
      <div class="detail-socials">
        <a class="btn" href="/api/teachers/import/template.csv" target="_blank" rel="noopener noreferrer">Download CSV Template</a>
        <a class="btn ghost" href="https://docs.google.com/spreadsheets/u/0/create" target="_blank" rel="noopener noreferrer">Buka Google Sheets</a>
      </div>
    </article>`;
    modal.classList.add("open");
    document.querySelector("#close").addEventListener("click", () => modal.classList.remove("open"));
}

function openDetail(key, item = {}) {
    const config = resources[key];
    const modal = document.querySelector("#modal");
    const box = document.querySelector("#modal-box");
    if (key === "users" && item.id) {
        const waHref = item.whatsapp ? `https://wa.me/${String(item.whatsapp).replace(/\D/g, "")}` : "";
        box.innerHTML = `
      <div class="toolbar"><h2>Detail ${config.title}</h2><button class="btn ghost" id="close">Tutup</button></div>
      <article class="detail-view">
        <div class="detail-head">
          <div class="detail-avatar"><span>${esc((item.name || item.email || "U").slice(0, 1).toUpperCase())}</span></div>
          <div>
            <h3>${esc(item.name || "-")}</h3>
            <p>${esc(item.email || "-")}</p>
            <span class="badge">${esc(item.role || "-")}</span>
            <span class="badge">${item.profileCompleted ? "Profil lengkap" : "Profil belum lengkap"}</span>
          </div>
        </div>
        <div class="detail-grid">
          <div><strong>Username</strong><p>${esc(item.username || "-")}</p></div>
          <div><strong>Email</strong><p>${esc(item.email || "-")}</p></div>
          <div><strong>WhatsApp</strong><p>${waHref ? `<a href="${esc(waHref)}" target="_blank" rel="noopener noreferrer">${esc(item.whatsapp)}</a>` : "-"}</p></div>
          <div><strong>Kecamatan</strong><p>${esc(item.districtName || "-")}</p></div>
          <div><strong>Desa/Kelurahan</strong><p>${esc(item.villageName || "-")}</p></div>
          <div><strong>Login Terakhir</strong><p>${esc(formatAdminDate(item.lastLoginAt))}</p></div>
          <div><strong>Dibuat</strong><p>${esc(formatAdminDate(item.createdAt))}</p></div>
        </div>
        <div class="detail-message">
          <strong>Alamat Detail</strong>
          <p>${esc(item.address || "-")}</p>
        </div>
      </article>`;
        modal.classList.add("open");
        document.querySelector("#close").addEventListener("click", () => modal.classList.remove("open"));
        return;
    }
    if (key === "complaints" && item.id) {
        const statusLabels = {new: "Baru", reviewed: "Ditinjau", resolved: "Selesai"};
        box.innerHTML = `
      <div class="toolbar"><h2>Pratinjau ${config.title}</h2><button class="btn ghost" id="close">Tutup</button></div>
      <article class="detail-view">
        <div class="detail-grid">
          <div><strong>Tanggal</strong><p>${esc(formatComplaintDate(item.createdAt))}</p></div>
          <div><strong>Status</strong><p>${esc(statusLabels[String(item.status || "").toLowerCase()] || item.status || "-")}</p></div>
          <div><strong>Nama</strong><p>${esc(item.name || "-")}</p></div>
          <div><strong>Peran Pelapor</strong><p>${esc(item.reporterRole || "-")}</p></div>
          <div><strong>Kelas/Unit</strong><p>${esc(item.classOrUnit || "-")}</p></div>
          <div><strong>Kategori</strong><p>${esc(item.category || "-")}</p></div>
          <div><strong>Telepon</strong><p>${esc(item.phone || "-")}</p></div>
          <div><strong>Email</strong><p>${esc(item.email || "-")}</p></div>
        </div>
        <div class="detail-message">
          <strong>Judul</strong>
          <p style="white-space:pre-wrap">${esc(item.title || "-")}</p>
        </div>
        <div class="detail-message">
          <strong>Isi Pengaduan</strong>
          <p style="white-space:pre-wrap">${esc(item.complaint || "-")}</p>
        </div>
        <div class="detail-message">
          <strong>Harapan</strong>
          <p style="white-space:pre-wrap">${esc(item.expectation || "-")}</p>
        </div>
        <div class="detail-message">
          <strong>Lampiran</strong>
          <p>${item.attachmentUrl ? `<a href="${esc(item.attachmentUrl)}" target="_blank" rel="noopener noreferrer">Lihat lampiran</a>` : "Tidak ada"}</p>
        </div>
      </article>`;
        modal.classList.add("open");
        document.querySelector("#close").addEventListener("click", () => modal.classList.remove("open"));
        return;
    }
    if (key !== "testimonials" || !item.id) return;
    const socialLinks = [
        item.whatsapp ? {label: "WhatsApp", href: item.whatsapp} : null,
        item.telegram ? {label: "Telegram", href: item.telegram} : null,
        item.instagram ? {label: "Instagram", href: item.instagram} : null,
        item.tiktok ? {label: "TikTok", href: item.tiktok} : null,
        item.facebook ? {label: "Facebook", href: item.facebook} : null,
        item.youtube ? {label: "YouTube", href: item.youtube} : null
    ].filter(Boolean);

    box.innerHTML = `
    <div class="toolbar"><h2>Detail ${config.title}</h2><button class="btn ghost" id="close">Tutup</button></div>
    <article class="detail-view">
      <div class="detail-head">
        <div class="detail-avatar">${item.photoUrl ? `<img src="${esc(item.photoUrl)}" alt="${esc(item.name)}">` : `<span>${esc((item.name || "A").slice(0, 1))}</span>`}</div>
        <div>
          <h3>${esc(item.name || "-")}</h3>
          <p>${esc([item.occupation, item.graduationYear ? `Angkatan ${item.graduationYear}` : ""].filter(Boolean).join(" - ") || "-")}</p>
          <span class="badge">${esc(item.status || "-")}</span>
        </div>
      </div>
      <div class="detail-grid">
        <div><strong>Tahun Lulus</strong><p>${esc(item.graduationYear || "-")}</p></div>
        <div><strong>Pekerjaan</strong><p>${esc(item.occupation || "-")}</p></div>
        <div><strong>WhatsApp</strong><p>${item.whatsapp ? `<a href="${esc(item.whatsapp)}" target="_blank" rel="noopener noreferrer">${esc(item.whatsapp)}</a>` : "-"}</p></div>
        <div><strong>Telegram</strong><p>${item.telegram ? `<a href="${esc(item.telegram)}" target="_blank" rel="noopener noreferrer">${esc(item.telegram)}</a>` : "-"}</p></div>
        <div><strong>Instagram</strong><p>${item.instagram ? `<a href="${esc(item.instagram)}" target="_blank" rel="noopener noreferrer">${esc(item.instagram)}</a>` : "-"}</p></div>
        <div><strong>TikTok</strong><p>${item.tiktok ? `<a href="${esc(item.tiktok)}" target="_blank" rel="noopener noreferrer">${esc(item.tiktok)}</a>` : "-"}</p></div>
        <div><strong>Facebook</strong><p>${item.facebook ? `<a href="${esc(item.facebook)}" target="_blank" rel="noopener noreferrer">${esc(item.facebook)}</a>` : "-"}</p></div>
        <div><strong>YouTube</strong><p>${item.youtube ? `<a href="${esc(item.youtube)}" target="_blank" rel="noopener noreferrer">${esc(item.youtube)}</a>` : "-"}</p></div>
        <div><strong>Dibuat</strong><p>${esc(item.createdAt || "-")}</p></div>
      </div>
      <div class="detail-message">
        <strong>Testimoni</strong>
        <p>${esc(item.message || "-")}</p>
      </div>
      ${socialLinks.length ? `<div class="detail-socials">${socialLinks.map((social) => `<a class="btn ghost" href="${esc(social.href)}" target="_blank" rel="noopener noreferrer">${esc(social.label)}</a>`).join("")}</div>` : ""}
    </article>`;
    modal.classList.add("open");
    document.querySelector("#close").addEventListener("click", () => modal.classList.remove("open"));
}

function formPayload(form, fields) {
    const data = Object.fromEntries(new FormData(form));
    for (const field of fields) {
        if (isBooleanField(field)) data[field] = form.querySelector(`[name="${field}"]`)?.checked || false;
    }
    return data;
}

function safeMarkdownUrl(value) {
    const url = String(value || "").trim();
    return /^(?:https?:\/\/|mailto:|tel:|\/)/i.test(url) ? url : "#";
}

function markdownInlinePreview(value) {
    const links = [];
    const tokenized = String(value || "").replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_match, label, url) => {
        const token = `@@MDLINK${links.length}@@`;
        links.push(`<a href="${esc(safeMarkdownUrl(url))}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`);
        return token;
    });
    let html = esc(tokenized)
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/__(.+?)__/g, "<strong>$1</strong>")
        .replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>")
        .replace(/(^|[^_])_([^_]+)_/g, "$1<em>$2</em>");
    links.forEach((link, index) => {
        html = html.replace(`@@MDLINK${index}@@`, link);
    });
    return html;
}

function parseMarkdownPair(line) {
    const match = String(line || "").match(/^([A-Za-z0-9][^:\/]{0,40}?)\s*:\s+(.+)$/);
    if (!match) return null;
    return {
        label: match[1].trim(),
        value: match[2].trim()
    };
}

function markdownPreview(value) {
    const lines = String(value || "").replace(/\r\n?/g, "\n").split("\n");
    const blocks = [];
    let listType = "";
    let listItems = [];
    const flushList = () => {
        if (!listType || !listItems.length) return;
        blocks.push(`<${listType}>${listItems.join("")}</${listType}>`);
        listType = "";
        listItems = [];
    };
    for (let index = 0; index < lines.length; index += 1) {
        const rawLine = lines[index];
        const line = rawLine.trim();
        if (!line) {
            flushList();
            continue;
        }
        const pair = parseMarkdownPair(line);
        if (pair) {
            flushList();
            const pairs = [pair];
            while (index + 1 < lines.length) {
                const next = parseMarkdownPair(lines[index + 1].trim());
                if (!next) break;
                pairs.push(next);
                index += 1;
            }
            blocks.push(`<div class="md-pairs">${pairs.map((item) => `<div class="md-pair"><span class="md-pair-label">${markdownInlinePreview(item.label)}</span><span class="md-pair-sep">:</span><span class="md-pair-value">${markdownInlinePreview(item.value)}</span></div>`).join("")}</div>`);
            continue;
        }
        const alignment = line.match(/^:::\s*(left|center|right|justify)\s*$/i);
        if (alignment) {
            flushList();
            const alignedLines = [];
            index += 1;
            while (index < lines.length && lines[index].trim() !== ":::") {
                alignedLines.push(lines[index]);
                index += 1;
            }
            blocks.push(`<div class="md-align md-align-${alignment[1].toLowerCase()}">${markdownPreview(alignedLines.join("\n"))}</div>`);
            continue;
        }
        const heading = line.match(/^(#{1,6})\s+(.+)$/);
        if (heading) {
            flushList();
            const level = Math.min(heading[1].length + 1, 4);
            blocks.push(`<h${level}>${markdownInlinePreview(heading[2])}</h${level}>`);
            continue;
        }
        const bullet = line.match(/^[-*+]\s+(.+)$/);
        if (bullet) {
            if (listType !== "ul") flushList();
            listType = "ul";
            listItems.push(`<li>${markdownInlinePreview(bullet[1])}</li>`);
            continue;
        }
        const numbered = line.match(/^\d+[.)]\s+(.+)$/);
        if (numbered) {
            if (listType !== "ol") flushList();
            listType = "ol";
            listItems.push(`<li>${markdownInlinePreview(numbered[1])}</li>`);
            continue;
        }
        const quote = line.match(/^>\s?(.+)$/);
        flushList();
        blocks.push(quote ? `<blockquote>${markdownInlinePreview(quote[1])}</blockquote>` : `<p>${markdownInlinePreview(line)}</p>`);
    }
    flushList();
    return blocks.join("") || '<p class="empty">Preview akan tampil di sini.</p>';
}

function setupMarkdownEditors(scope = document) {
    scope.querySelectorAll("[data-markdown-field]").forEach((editor) => {
        if (editor.dataset.markdownReady === "true") return;
        editor.dataset.markdownReady = "true";
        const input = editor.querySelector("[data-markdown-input]");
        const preview = editor.querySelector("[data-markdown-preview]");
        if (!input || !preview) return;
        const updatePreview = () => {
            preview.innerHTML = markdownPreview(input.value);
        };
        const replaceSelection = (before, after = before, fallback = "teks") => {
            const start = input.selectionStart;
            const end = input.selectionEnd;
            const selected = input.value.slice(start, end) || fallback;
            input.setRangeText(`${before}${selected}${after}`, start, end, "select");
            input.focus();
            updatePreview();
        };
        const prefixLines = (prefix) => {
            const start = input.selectionStart;
            const end = input.selectionEnd;
            const selected = input.value.slice(start, end) || "item daftar";
            const formatted = selected.split("\n").map((line, index) => typeof prefix === "function" ? `${prefix(index)}${line}` : `${prefix}${line}`).join("\n");
            input.setRangeText(formatted, start, end, "select");
            input.focus();
            updatePreview();
        };
        const alignSelection = (alignment) => {
            const start = input.selectionStart;
            const end = input.selectionEnd;
            const selected = input.value.slice(start, end) || "teks";
            input.setRangeText(`::: ${alignment}\n${selected}\n:::`, start, end, "select");
            input.focus();
            updatePreview();
        };
        editor.querySelectorAll("[data-markdown-action]").forEach((button) => button.addEventListener("click", () => {
            const action = button.dataset.markdownAction;
            if (action === "heading") prefixLines("## ");
            if (action === "bold") replaceSelection("**", "**");
            if (action === "italic") replaceSelection("*", "*");
            if (action === "bullet") prefixLines("- ");
            if (action === "number") prefixLines((index) => `${index + 1}. `);
            if (action === "quote") prefixLines("> ");
            if (action === "code") replaceSelection("`", "`");
            if (action === "link") replaceSelection("[", "](https://...)", "teks tautan");
        }));
        editor.querySelectorAll("[data-markdown-align]").forEach((button) => button.addEventListener("click", () => {
            alignSelection(button.dataset.markdownAlign || "left");
        }));
        input.addEventListener("input", updatePreview);
        editor.querySelector(".markdown-preview-panel")?.addEventListener("toggle", updatePreview);
        updatePreview();
    });
}

function wireImageUploadField({
                                  input,
                                  initialValue = "",
                                  title,
                                  description,
                                  successText,
                                  emptyText = "Belum ada file yang dipilih."
                              }) {
    const field = input?.closest(".field");
    if (!field || field.querySelector("[data-inline-upload]")) return;
    field.insertAdjacentHTML("beforeend", `
    <div class="inline-upload" data-inline-upload>
      <div class="inline-upload-head">
        <strong>${esc(title)}</strong>
        <span>${esc(description)}</span>
      </div>
      <div class="inline-upload-row">
        <input type="file" accept="image/*" data-banner-file>
        <button class="btn secondary" type="button" data-banner-upload>Upload Gambar</button>
      </div>
      <p class="inline-upload-status" data-banner-status>${initialValue ? "Gambar sudah terpasang." : esc(emptyText)}</p>
      <div class="inline-upload-preview${initialValue ? "" : " hidden"}" data-banner-preview-wrap>
        <img src="${esc(initialValue)}" alt="Preview banner" data-banner-preview>
      </div>
    </div>`);

    const uploadButton = field.querySelector("[data-banner-upload]");
    const fileInput = field.querySelector("[data-banner-file]");
    const status = field.querySelector("[data-banner-status]");
    const previewWrap = field.querySelector("[data-banner-preview-wrap]");
    const preview = field.querySelector("[data-banner-preview]");

    uploadButton?.addEventListener("click", async () => {
        const file = fileInput?.files?.[0];
        if (!file) {
            notify("Pilih file gambar terlebih dahulu.", "warning");
            return;
        }
        const payload = new FormData();
        payload.append("file", file);
        uploadButton.disabled = true;
        uploadButton.textContent = "Mengunggah...";
        if (status) status.textContent = "Sedang mengunggah gambar...";
        try {
            const res = await fetch("/api/upload", {method: "POST", body: payload});
            const json = await res.json();
            if (!json.ok) throw new Error(json.error?.message || "Upload gambar gagal.");
            input.value = json.data.url || "";
            if (preview && previewWrap) {
                preview.src = json.data.url || "";
                previewWrap.classList.remove("hidden");
            }
            if (status) status.textContent = "Upload selesai. URL gambar terisi otomatis.";
            notify(successText);
        } catch (error) {
            if (status) status.textContent = error.message || "Upload gambar gagal.";
            notify(error.message || "Upload gambar gagal.", "error");
        } finally {
            uploadButton.disabled = false;
            uploadButton.textContent = "Upload Gambar";
        }
    });
}

function wireKnownImageUploadFields(form, data = {}) {
    Object.entries(imageUploadFieldConfig).forEach(([fieldName, config]) => {
        const input = form.querySelector(`input[name="${fieldName}"]`);
        if (!input) return;
        wireImageUploadField({
            input,
            initialValue: String(data?.[fieldName] || input.value || "").trim(),
            title: config.title,
            description: config.description,
            successText: config.successText
        });
    });
}

function openForm(key, item = {}) {
    const config = resources[key];
    const modal = document.querySelector("#modal");
    const box = document.querySelector("#modal-box");
    box.innerHTML = `
    <div class="toolbar"><h2>${item.id ? "Edit" : "Tambah"} ${config.title}</h2><button class="btn ghost" id="close">Tutup</button></div>
    <form class="form" id="resource-form">${key === "complaints" && item.id ? `<div class="field"><label>Tanggal Pengaduan</label><input value="${esc(formatComplaintDate(item.createdAt))}" readonly></div>` : ""}${formFields(config, item)}<button class="btn">Simpan</button></form>`;
    modal.classList.add("open");
    document.querySelector("#close").addEventListener("click", () => modal.classList.remove("open"));
    const form = document.querySelector("#resource-form");
    setupMarkdownEditors(form);
    wireKnownImageUploadFields(form, item);
    if (key === "articles") {
        const articleMajorSelect = form.querySelector("[data-article-major-select]");
        const articleMajorName = form.querySelector("[data-article-major-name]");
        if (articleMajorSelect || articleMajorName) {
            api("/api/majors").then((list) => {
                const majorList = Array.isArray(list) ? list : [];
                if (articleMajorSelect) {
                    const selectedMajor = Number(articleMajorSelect.dataset.selected || 0);
                    articleMajorSelect.innerHTML = `<option value="" ${selectedMajor === 0 ? "selected" : ""}>Tidak ada</option>${majorList
                        .map((major) => `<option value="${major.id}" ${selectedMajor === Number(major.id) ? "selected" : ""}>${esc(major.name)}</option>`)
                        .join("")}`;
                }
                if (articleMajorName) {
                    const ownMajor = majorList.find((major) => Number(major.id) === Number(currentAdminUser?.majorId || 0));
                    if (ownMajor) articleMajorName.textContent = ownMajor.name;
                }
            }).catch(() => {
            });
        }
    }
    if (key === "users") {
        const roleSelect = form.querySelector('[name="role"]');
        const toggleEditorFields = () => {
            const isEditor = roleSelect?.value === "editor";
            form.querySelectorAll("[data-editor-group-field], [data-editor-major-field]").forEach((el) => {
                el.hidden = !isEditor;
            });
        };
        roleSelect?.addEventListener("change", toggleEditorFields);
        toggleEditorFields();
        const groupSelect = form.querySelector('[name="editorGroup"]');
        const penulisHint = form.querySelector("[data-penulis-domain-hint]");
        const togglePenulisHint = () => {
            if (penulisHint) penulisHint.hidden = groupSelect?.value !== "penulis";
        };
        groupSelect?.addEventListener("change", togglePenulisHint);
        togglePenulisHint();
        const majorSelect = form.querySelector("[data-major-select]");
        if (majorSelect) {
            api("/api/majors").then((list) => {
                const selectedMajor = Number(majorSelect.dataset.selected || 0);
                const options = (Array.isArray(list) ? list : [])
                    .map((major) => `<option value="${major.id}" ${selectedMajor === Number(major.id) ? "selected" : ""}>${esc(major.name)}</option>`)
                    .join("");
                majorSelect.innerHTML = `<option value="0" ${selectedMajor === 0 ? "selected" : ""}>Tidak dibatasi</option>${options}`;
            }).catch(() => {
            });
        }
    }
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const method = item.id ? "PUT" : "POST";
        const path = item.id ? `${config.path}/${item.id}` : config.path;
        const payload = formPayload(event.target, config.fields);
        if (key === "users") {
            payload.editorGroup = String(form.querySelector('[name="editorGroup"]')?.value || "");
            payload.majorId = Number(form.querySelector('[name="majorId"]')?.value || 0);
        }
        try {
            await api(path, {method, body: JSON.stringify(payload)});
        } catch (error) {
            notify(error.message || "Data gagal disimpan.", "error");
            return;
        }
        modal.classList.remove("open");
        await resourcePage(key);
        await updateMenuBadges();
    });
}

// --- Ruang Workshop: kelola materi + moderasi tugas peserta per agenda ---
async function openWorkshopAdmin(agendaId) {
    const agenda = rows.find((row) => row.id === agendaId) || await api(`/api/agendas/${agendaId}`);
    const main = document.querySelector("#main");
    const submissionStatusLabels = {pending: "Menunggu Persetujuan", approved: "Disetujui", rejected: "Ditolak"};
    let materials = [];
    let submissions = [];
    let editingMaterialId = 0;

    main.innerHTML = `
    <div class="toolbar">
      <div><h1>Ruang Workshop</h1><p>${esc(agenda?.title || "Agenda")} — kelola materi dan tugas peserta workshop.</p></div>
      <div class="toolbar-actions"><button class="btn ghost" type="button" data-workshop-back>Kembali ke Agenda</button></div>
    </div>
    <div class="card">
      <h2>Materi Workshop</h2>
      <p class="hint">Materi dapat berisi banyak item: berkas unggahan atau tautan luar. Urutan tampil mengikuti kolom Urutan, lalu urutan penambahan.</p>
      <div data-workshop-materials><p class="hint">Memuat materi…</p></div>
      <form class="form" data-workshop-material-form>
        <h3 data-workshop-material-form-title>Tambah Materi</h3>
        <div class="field"><label>Judul Materi</label><input name="title" required placeholder="cth. Slide Sesi 1 — Pengenalan"></div>
        <div class="field"><label>Jenis</label><select name="kind">
          <option value="file">Berkas unggahan</option>
          <option value="link">Tautan luar</option>
        </select></div>
        <div class="field"><label>URL Materi</label><input name="url" required placeholder="Terisi otomatis setelah upload, atau tempel tautan https://...">
          <div class="inline-upload-row">
            <input type="file" data-workshop-material-file>
            <button class="btn secondary" type="button" data-workshop-material-upload>Upload Berkas</button>
          </div>
          <p class="hint" data-workshop-material-upload-status>Pilih berkas lalu klik Upload Berkas untuk mengisi URL secara otomatis.</p>
        </div>
        <div class="field"><label>Keterangan (opsional)</label><textarea name="description" rows="2"></textarea></div>
        <div class="field"><label>Urutan Tampil</label><input type="number" name="sortOrder" value="0"></div>
        <div class="toolbar-actions">
          <button class="btn" type="submit">Simpan Materi</button>
          <button class="btn ghost" type="button" data-workshop-material-cancel hidden>Batal Edit</button>
        </div>
      </form>
    </div>
    <div class="card">
      <h2>Tugas Masuk</h2>
      <div class="toolbar">
        <p class="hint">Tugas yang disetujui tampil di Galeri Karya pada halaman agenda. Tugas yang ditolak tidak tampil.</p>
        <select data-workshop-submission-filter class="admin-filter">
          <option value="pending" ${workshopSubmissionFilter === "pending" ? "selected" : ""}>Menunggu Persetujuan</option>
          <option value="approved" ${workshopSubmissionFilter === "approved" ? "selected" : ""}>Disetujui</option>
          <option value="rejected" ${workshopSubmissionFilter === "rejected" ? "selected" : ""}>Ditolak</option>
          <option value="all" ${workshopSubmissionFilter === "all" ? "selected" : ""}>Semua Status</option>
        </select>
      </div>
      <div data-workshop-submissions><p class="hint">Memuat tugas masuk…</p></div>
    </div>`;

    main.querySelector("[data-workshop-back]").addEventListener("click", () => resourcePage("agendas"));

    const materialsEl = main.querySelector("[data-workshop-materials]");
    const materialForm = main.querySelector("[data-workshop-material-form]");
    const materialFormTitle = main.querySelector("[data-workshop-material-form-title]");
    const materialCancel = main.querySelector("[data-workshop-material-cancel]");

    const resetMaterialForm = () => {
        editingMaterialId = 0;
        materialForm.reset();
        materialFormTitle.textContent = "Tambah Materi";
        materialCancel.hidden = true;
    };

    const renderMaterials = () => {
        if (!materials.length) {
            materialsEl.innerHTML = '<p class="hint">Belum ada materi. Tambahkan lewat formulir di bawah ini.</p>';
            return;
        }
        materialsEl.innerHTML = `
      <div class="table-wrap"><table>
        <thead><tr><th>Urutan</th><th>Judul</th><th>Jenis</th><th>URL</th><th>Aksi</th></tr></thead>
        <tbody>${materials.map((item) => `
          <tr>
            <td>${esc(item.sortOrder ?? 0)}</td>
            <td>${esc(item.title)}${item.description ? `<br><span class="hint">${esc(item.description)}</span>` : ""}</td>
            <td>${item.kind === "file" ? "Berkas" : "Tautan"}</td>
            <td><a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Buka</a></td>
            <td>
              <button class="btn ghost" type="button" data-workshop-material-edit="${item.id}">Edit</button>
              <button class="btn danger" type="button" data-workshop-material-delete="${item.id}">Hapus</button>
            </td>
          </tr>`).join("")}</tbody>
      </table></div>`;
        materialsEl.querySelectorAll("[data-workshop-material-edit]").forEach((button) =>
            button.addEventListener("click", () => {
                const item = materials.find((row) => row.id === Number(button.dataset.workshopMaterialEdit));
                if (!item) return;
                editingMaterialId = item.id;
                materialFormTitle.textContent = `Edit Materi — ${item.title}`;
                materialForm.elements.title.value = item.title || "";
                materialForm.elements.kind.value = item.kind || "file";
                materialForm.elements.url.value = item.url || "";
                materialForm.elements.description.value = item.description || "";
                materialForm.elements.sortOrder.value = item.sortOrder ?? 0;
                materialCancel.hidden = false;
                materialForm.scrollIntoView({behavior: "smooth", block: "start"});
            }));
        materialsEl.querySelectorAll("[data-workshop-material-delete]").forEach((button) =>
            button.addEventListener("click", async () => {
                const item = materials.find((row) => row.id === Number(button.dataset.workshopMaterialDelete));
                const confirmed = await confirmAction({
                    title: "Hapus Materi",
                    message: `Materi "${item?.title || ""}" akan dihapus dari Ruang Workshop.`,
                    confirmLabel: "Hapus",
                    danger: true
                });
                if (!confirmed) return;
                try {
                    await api(`/api/workshop-materials/${button.dataset.workshopMaterialDelete}`, {method: "DELETE"});
                    if (editingMaterialId === Number(button.dataset.workshopMaterialDelete)) resetMaterialForm();
                    await loadMaterials();
                    notify("Materi berhasil dihapus.");
                } catch (error) {
                    notify(error.message || "Materi gagal dihapus.", "error");
                }
            }));
    };

    const loadMaterials = async () => {
        try {
            materials = await api(`/api/agendas/${agendaId}/workshop-materials`);
            renderMaterials();
        } catch (error) {
            materialsEl.innerHTML = `<p class="hint">${esc(error.message || "Materi gagal dimuat.")}</p>`;
        }
    };

    materialForm.querySelector("[data-workshop-material-upload]").addEventListener("click", async (event) => {
        const fileInput = materialForm.querySelector("[data-workshop-material-file]");
        const status = materialForm.querySelector("[data-workshop-material-upload-status]");
        const file = fileInput?.files?.[0];
        if (!file) {
            notify("Pilih berkas terlebih dahulu.", "warning");
            return;
        }
        const button = event.currentTarget;
        const payload = new FormData();
        payload.append("file", file);
        button.disabled = true;
        button.textContent = "Mengunggah...";
        if (status) status.textContent = "Sedang mengunggah berkas...";
        try {
            const res = await fetch("/api/upload", {method: "POST", body: payload});
            const json = await res.json();
            if (!json.ok) throw new Error(json.error?.message || "Upload berkas gagal.");
            materialForm.elements.url.value = json.data.url || "";
            materialForm.elements.kind.value = "file";
            if (status) status.textContent = "Upload selesai. URL materi terisi otomatis.";
            notify("Berkas materi berhasil diupload.");
        } catch (error) {
            if (status) status.textContent = error.message || "Upload berkas gagal.";
            notify(error.message || "Upload berkas gagal.", "error");
        } finally {
            button.disabled = false;
            button.textContent = "Upload Berkas";
        }
    });

    materialCancel.addEventListener("click", resetMaterialForm);
    materialForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const payload = {
            title: materialForm.elements.title.value.trim(),
            kind: materialForm.elements.kind.value,
            url: materialForm.elements.url.value.trim(),
            description: materialForm.elements.description.value.trim(),
            sortOrder: Number(materialForm.elements.sortOrder.value || 0)
        };
        try {
            if (editingMaterialId) {
                await api(`/api/workshop-materials/${editingMaterialId}`, {
                    method: "PUT",
                    body: JSON.stringify(payload)
                });
                notify("Materi berhasil diperbarui.");
            } else {
                await api(`/api/agendas/${agendaId}/workshop-materials`, {
                    method: "POST",
                    body: JSON.stringify(payload)
                });
                notify("Materi berhasil ditambahkan.");
            }
            resetMaterialForm();
            await loadMaterials();
        } catch (error) {
            notify(error.message || "Materi gagal disimpan.", "error");
        }
    });

    const submissionsEl = main.querySelector("[data-workshop-submissions]");
    const renderSubmissions = () => {
        if (!submissions.length) {
            submissionsEl.innerHTML = '<p class="hint">Tidak ada tugas pada saringan ini.</p>';
            return;
        }
        submissionsEl.innerHTML = `
      <div class="table-wrap"><table>
        <thead><tr><th>Peserta</th><th>Karya</th><th>Tanggal</th><th>Status</th><th>Aksi</th></tr></thead>
        <tbody>${submissions.map((item) => {
            const target = item.fileUrl || item.linkUrl || "";
            return `
          <tr>
            <td>${esc(item.userName || "-")}<br><span class="hint">${esc(item.schoolName || "-")}</span></td>
            <td>${esc(item.title)}${item.description ? `<br><span class="hint">${esc(item.description)}</span>` : ""}${target ? `<br><a href="${esc(target)}" target="_blank" rel="noopener noreferrer">Buka Karya</a>` : ""}</td>
            <td>${esc(formatComplaintDate(item.createdAt))}</td>
            <td>${esc(submissionStatusLabels[item.status] || item.status || "-")}</td>
            <td>
              ${item.status !== "approved" ? `<button class="btn" type="button" data-workshop-submission-status="approved" data-id="${item.id}">Setujui</button>` : ""}
              ${item.status !== "rejected" ? `<button class="btn ghost" type="button" data-workshop-submission-status="rejected" data-id="${item.id}">Tolak</button>` : ""}
              ${item.status !== "pending" ? `<button class="btn ghost" type="button" data-workshop-submission-status="pending" data-id="${item.id}">Tunda</button>` : ""}
              <button class="btn danger" type="button" data-workshop-submission-delete="${item.id}">Hapus</button>
            </td>
          </tr>`;
        }).join("")}</tbody>
      </table></div>`;
        submissionsEl.querySelectorAll("[data-workshop-submission-status]").forEach((button) =>
            button.addEventListener("click", async () => {
                try {
                    await api(`/api/workshop-submissions/${button.dataset.id}/status`, {
                        method: "PUT",
                        body: JSON.stringify({status: button.dataset.workshopSubmissionStatus})
                    });
                    notify("Status tugas berhasil diperbarui.");
                    await loadSubmissions();
                    await updateMenuBadges();
                } catch (error) {
                    notify(error.message || "Status tugas gagal diperbarui.", "error");
                }
            }));
        submissionsEl.querySelectorAll("[data-workshop-submission-delete]").forEach((button) =>
            button.addEventListener("click", async () => {
                const item = submissions.find((row) => row.id === Number(button.dataset.workshopSubmissionDelete));
                const confirmed = await confirmAction({
                    title: "Hapus Tugas Peserta",
                    message: `Tugas "${item?.title || ""}" dari ${item?.userName || "peserta"} akan dihapus permanen.`,
                    confirmLabel: "Hapus",
                    danger: true
                });
                if (!confirmed) return;
                try {
                    await api(`/api/workshop-submissions/${button.dataset.workshopSubmissionDelete}`, {method: "DELETE"});
                    notify("Tugas berhasil dihapus.");
                    await loadSubmissions();
                    await updateMenuBadges();
                } catch (error) {
                    notify(error.message || "Tugas gagal dihapus.", "error");
                }
            }));
    };

    const loadSubmissions = async () => {
        try {
            const query = workshopSubmissionFilter === "all" ? "" : `?status=${encodeURIComponent(workshopSubmissionFilter)}`;
            submissions = await api(`/api/agendas/${agendaId}/workshop-submissions${query}`);
            renderSubmissions();
        } catch (error) {
            submissionsEl.innerHTML = `<p class="hint">${esc(error.message || "Tugas masuk gagal dimuat.")}</p>`;
        }
    };

    main.querySelector("[data-workshop-submission-filter]").addEventListener("change", (event) => {
        workshopSubmissionFilter = String(event.target.value || "pending");
        loadSubmissions();
    });

    await loadMaterials();
    await loadSubmissions();
}

function uploadPage() {
    document.querySelector("#main").innerHTML = `
    <div class="toolbar"><div><h1>Upload File</h1><p>Unggah gambar atau dokumen ke storage aplikasi.</p></div></div>
    <form class="card form" id="upload-form">
      <div class="field"><label>File</label><input type="file" name="file" required></div>
      <button class="btn">Upload</button>
      <p id="upload-result"></p>
    </form>`;
    document.querySelector("#upload-form").addEventListener("submit", async (event) => {
        event.preventDefault();
        const res = await fetch("/api/upload", {method: "POST", body: new FormData(event.target)});
        const json = await res.json();
        if (!json.ok) return notify(json.error?.message || "Upload gagal", "error");
        document.querySelector("#upload-result").innerHTML = `URL file: <a href="${esc(json.data.url)}" target="_blank">${esc(json.data.url)}</a>`;
        notify("File berhasil diupload.");
    });
}

if (location.pathname === "/admin/login") loginView();
else dashboardView();
