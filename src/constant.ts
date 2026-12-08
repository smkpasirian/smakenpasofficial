import {join} from "node:path";
import * as fs from "node:fs";

let web_url = process.env.WEB_URL || "https://www.smkpasirian-lmj.sch.id";
if (!web_url.startsWith("http://") && !web_url.startsWith("https://")) {
    web_url = `https://${web_url}`;
}

let dbPath = process.env.DATABASE_URL || "./data/database/database.db";

if (dbPath.startsWith("file://")) {
    dbPath = dbPath.slice(7);
} else if (dbPath.startsWith("sqlite://")) {
    dbPath = dbPath.slice(9);
}
// check if the db file is absolute path, if not, make it relative to the current working directory
if (!dbPath.startsWith("/") && !dbPath.startsWith("file://") && !dbPath.startsWith("sqlite://")) {
    const cwd = process.cwd();
    const relativePath = dbPath.startsWith("./") ? dbPath.slice(2) : dbPath;
    const absolutePath = `${cwd}/${relativePath}`;
    process.env.DATABASE_URL = absolutePath;
    dbPath = absolutePath;
}

let tokenSecret = process.env.TOKEN_SECRET ?? "";
if (!tokenSecret) {
    console.warn("TOKEN_SECRET is not set. Using a default secret for testing purposes.");
    tokenSecret = "default-secret";
} else if (tokenSecret.length < 32) {
    console.warn("TOKEN_SECRET is too short. Using a default secret for testing purposes.");
    tokenSecret = "default-secret";
}

let uploadDir = process.env.UPLOAD_DIR || "./data/uploads";
if (!uploadDir.startsWith("/") && !uploadDir.match(/^[a-zA-Z]:\\/)) {
    if (!uploadDir.startsWith("./")) {
        uploadDir = `./${uploadDir}`;
    }
    // make absolute path relative to current working directory
    uploadDir = join(process.cwd(), uploadDir);
}
// remove trailing slash
uploadDir = uploadDir.replace(/\/+$/, "");

console.log(`Database path: ${dbPath}`);
console.log(`Token secret: ${'*'.repeat(tokenSecret.length)}`);
console.log(`Web URL: ${web_url}`);
console.log(`Upload directory: ${uploadDir}`);

let S3Endpoint = process.env.S3_ENDPOINT || "";
let S3AccessKey = process.env.S3_ACCESS_KEY || "";
let S3SecretKey = process.env.S3_SECRET_KEY || "";
let S3Bucket = process.env.S3_BUCKET || "";
let S3Region = process.env.S3_REGION || "";
let S3ForcePathStyle = process.env.S3_FORCE_PATH_STYLE || "";
let S3PublicBaseURL = process.env.S3_PUBLIC_BASE_URL || "";
let S3PrivateBaseURL = process.env.S3_PRIVATE_BASE_URL || "";
let port = process.env.PORT || "2005";
if (!port) {
    console.warn("PORT is not set. Using a default port for testing purposes.");
    port = "2005";
}
if (Number.isNaN(parseInt(port))) {
    console.warn("PORT is not a valid number. Using a default port for testing purposes.");
    port = "2005";
}

// if upload dir does not exist, create it
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
} else if (!fs.statSync(uploadDir).isDirectory()) {
    console.error(`UPLOAD_DIR path exists but is not a directory: ${uploadDir}`);
    process.exit(1);
}
let wordPressUrl = process.env.WORDPRESS_URL || "https://blog.smknpasirian-lmj.sch.id";
export const WORDPRESS_URL = wordPressUrl;
export const PORT = port;
export const S3_ENDPOINT= S3Endpoint;
export const S3_ACCESS_KEY= S3AccessKey;
export const S3_SECRET_KEY= S3SecretKey;
export const S3_BUCKET= S3Bucket;
export const S3_REGION= S3Region;
export const S3_FORCE_PATH_STYLE= S3ForcePathStyle;
export const S3_PUBLIC_BASE_URL= S3PublicBaseURL;
export const S3_PRIVATE_BASE_URL= S3PrivateBaseURL;
export const TOKEN_SECRET = tokenSecret;
export const WEB_URL = web_url;
export const DATABASE_URL = dbPath;
export const UPLOAD_DIR = uploadDir;
export const GOOGLE_CLIENT_ID= process.env.GOOGLE_CLIENT_ID || "";
export const GOOGLE_CLIENT_SECRET= process.env.GOOGLE_CLIENT_SECRET || "";
export const GOOGLE_REDIRECT_URI= process.env.GOOGLE_REDIRECT_URI || `${WEB_URL}/api/auth/google/callback`;