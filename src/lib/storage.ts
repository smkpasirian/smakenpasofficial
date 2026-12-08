import {mkdir, writeFile} from "node:fs/promises";
import {extname, join} from "node:path";
import {PutObjectCommand, S3Client} from "@aws-sdk/client-s3";
import {
    S3_ACCESS_KEY,
    S3_BUCKET,
    S3_ENDPOINT,
    S3_FORCE_PATH_STYLE,
    S3_PUBLIC_BASE_URL,
    S3_REGION,
    S3_SECRET_KEY,
    UPLOAD_DIR
} from "../constant";

export type StoredFile = {
    name: string;
    originalName: string;
    mimeType: string;
    size: number;
    storageKey: string;
    url: string;
};

type S3Config = {
    endpoint: string;
    accessKey: string;
    secretKey: string;
    bucket: string;
    region: string;
    forcePathStyle: boolean;
    publicBaseUrl: string;
};

function trimTrailingSlash(value: string) {
    return value.replace(/\/+$/, "");
}

function normalizeS3Config(): S3Config | null {
    const endpoint = String(S3_ENDPOINT).trim();
    const accessKey = String(S3_ACCESS_KEY).trim();
    const secretKey = String(S3_SECRET_KEY).trim();
    const bucket = String(S3_BUCKET).trim();
    if (!endpoint || !accessKey || !secretKey || !bucket) {
        return null;
    }
    const publicBaseUrl = trimTrailingSlash(String(S3_PUBLIC_BASE_URL || endpoint).trim());
    return {
        endpoint: trimTrailingSlash(endpoint),
        accessKey,
        secretKey,
        bucket,
        region: String(S3_REGION || "us-east-1").trim() || "us-east-1",
        forcePathStyle: String(S3_FORCE_PATH_STYLE || "true").trim().toLowerCase() === "true",
        publicBaseUrl
    };
}

let s3Client: S3Client | null = null;

function getS3Client(config: S3Config) {
    if (!s3Client) {
        s3Client = new S3Client({
            region: config.region,
            endpoint: config.endpoint,
            credentials: {
                accessKeyId: config.accessKey,
                secretAccessKey: config.secretKey
            },
            forcePathStyle: config.forcePathStyle
        });
    }
    return s3Client;
}

function safeFileName(fileName: string) {
    return fileName.replace(/[^a-zA-Z0-9._-]/g, "-");
}

function publicObjectUrl(config: S3Config, storageKey: string) {
    return `${config.publicBaseUrl}/${config.bucket}/${storageKey}`;
}

export function storageMode() {
    return normalizeS3Config() ? "rustfs" : "local";
}

export const UuidV7 = () => {
    const timestamp = Date.now();
    const randomBytes = crypto.getRandomValues(new Uint8Array(10));
    const uuidv7 = new Uint8Array(16);

    // Set the timestamp (48 bits)
    uuidv7[0] = (timestamp >> 40) & 0xff;
    uuidv7[1] = (timestamp >> 32) & 0xff;
    uuidv7[2] = (timestamp >> 24) & 0xff;
    uuidv7[3] = (timestamp >> 16) & 0xff;
    uuidv7[4] = (timestamp >> 8) & 0xff;
    uuidv7[5] = timestamp & 0xff;

    // Set the version (4 bits)
    uuidv7[6] = (randomBytes[0] & 0x0f) | 0x70;

    // Set the random bytes (62 bits)
    uuidv7[7] = randomBytes[1];
    uuidv7[8] = randomBytes[2];
    uuidv7[9] = randomBytes[3];
    uuidv7[10] = randomBytes[4];
    uuidv7[11] = randomBytes[5];
    uuidv7[12] = randomBytes[6];
    uuidv7[13] = randomBytes[7];
    uuidv7[14] = randomBytes[8];
    uuidv7[15] = randomBytes[9];

    // Convert to hexadecimal string
    const hexArray = Array.from(uuidv7, (byte) => byte.toString(16).padStart(2, '0'));
    return `${hexArray.slice(0, 4).join('')}-${hexArray.slice(4, 6).join('')}-${hexArray.slice(6, 8).join('')}-${hexArray.slice(8, 10).join('')}-${hexArray.slice(
10, 16).join('')}`;
}

export async function storeUploadedFile(input: File, folder = "uploads"): Promise<StoredFile> {
    let ext = extname(input.name).toLowerCase();
    ext = ext.startsWith(".") ? ext : `.${ext}`;
    // using UuidV7 to generate a unique filename to avoid collisions
    const safeName = UuidV7() + ext;
    // date UTC
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = String(now.getUTCMonth() + 1).padStart(2, "0");
    const day = String(now.getUTCDate()).padStart(2, "0");
    const uploadFolder = join(UPLOAD_DIR, year.toString(), month, day);
    // const storageKey = `${folder}/${Date.now()}-${crypto.randomUUID()}${extname(safeName)}`;
    const mimeType = input.type || "application/octet-stream";
    const size = input.size;
    const body = Buffer.from(await input.arrayBuffer());
    const s3 = normalizeS3Config();
    const localKey = `${year}/${month}/${day}/${safeName}`;
    const storageKey = `${folder}/${localKey}`;
    const path = join(uploadFolder, `${safeName}`);
    if (s3) {
        await getS3Client(s3).send(new PutObjectCommand({
            Bucket: s3.bucket,
            Key: storageKey,
            Body: body,
            ContentType: mimeType
        }));
        return {
            name: safeName,
            originalName: input.name,
            mimeType,
            size,
            storageKey,
            url: publicObjectUrl(s3, storageKey)
        };
    }

    await mkdir(uploadFolder, {recursive: true});
    // const localKey = storageKey.split("/").pop() || `${Date.now()}-${safeName}`;
    // const path = join(UPLOAD_DIR, localKey);
    await writeFile(path, body);
    return {
        name: safeName,
        originalName: input.name,
        mimeType,
        size,
        storageKey: storageKey,
        url: `/uploads/${localKey}`
    };
}

export function storageSetup() {
    const s3 = normalizeS3Config();
    if (!s3) {
        return {
            mode: "local" as const,
            UPLOAD_DIR
        };
    }
    return {
        mode: "rustfs" as const,
        endpoint: s3.endpoint,
        bucket: s3.bucket,
        publicBaseUrl: s3.publicBaseUrl,
        region: s3.region,
        forcePathStyle: s3.forcePathStyle
    };
}
