const crypto = require("crypto")


const ENV = require("../config/env")

//const ALGO = "aes-256-gcm";

const getMasterKey = () => {
    const hex = ENV.encryption_master_key;
    if (!hex || !/^[0-9a-fA-F]{64}$/.test(hex)) {
        throw new Error("ENCRYPTION_MASTER_KEY must be 64 hex characters (32 bytes)");
    }
    return Buffer.from(hex, "hex");
};

getMasterKey(); // fail at startup if the key is missing or malformed

const toB64 = (buf) => buf.toString("base64");
const fromB64 = (str) => Buffer.from(str, "base64");

// Encrypts a file buffer with a brand-new random key,
// then locks that key with the master key.
const encryptBuffer = (plainBuffer) => {
    const masterKey = getMasterKey();

    // 1. encrypt the file with a one-time data key
    const dataKey = crypto.randomBytes(32);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv(ENV.encryption_algo, dataKey, iv);
    const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
    const authTag = cipher.getAuthTag();

    // 2. lock the data key with the master key
    const keyIv = crypto.randomBytes(12);
    const keyCipher = crypto.createCipheriv(ENV.encryption_algo, masterKey, keyIv);
    const wrappedKey = Buffer.concat([keyCipher.update(dataKey), keyCipher.final()]);
    const keyTag = keyCipher.getAuthTag();

    return {
        encrypted,
        meta: {
            iv: toB64(iv),
            authTag: toB64(authTag),
            wrappedKey: toB64(wrappedKey),
            keyIv: toB64(keyIv),
            keyTag: toB64(keyTag),
            keyVersion: 1, // lets you rotate the master key later
        },
    };
};

// Reverses encryptBuffer. Throws if the data was tampered with or the key is wrong.
const decryptBuffer = (encryptedBuffer, meta) => {
    const masterKey = getMasterKey();

    // 1. unlock the data key
    const keyDecipher = crypto.createDecipheriv(ENV.encryption_algo, masterKey, fromB64(meta.keyIv));
    keyDecipher.setAuthTag(fromB64(meta.keyTag));
    const dataKey = Buffer.concat([keyDecipher.update(fromB64(meta.wrappedKey)),
    keyDecipher.final(),
    ]);

    // 2. decrypt the file
    const decipher = crypto.createDecipheriv(ENV.encryption_algo, dataKey, fromB64(meta.iv));
    decipher.setAuthTag(fromB64(meta.authTag));
    return Buffer.concat([decipher.update(encryptedBuffer), decipher.final()]);



};

// Fingerprint of the ORIGINAL file, used only to detect duplicates.
// Keyed (HMAC) so a stolen database can't be used to test
// "is this known file stored here?"
const hashBuffer = (plainBuffer) => {
    // derive a separate key for hashing, so the master key itself isn't reused directly
    const dedupeKey = crypto
        .createHmac("sha256", getMasterKey())
        .update("dedupe-key-v1")
        .digest();

    return crypto.createHmac("sha256", dedupeKey).update(plainBuffer).digest("hex");
};

module.exports = { encryptBuffer, decryptBuffer, hashBuffer };
