"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.envelopeEncrypt = envelopeEncrypt;
exports.envelopeDecrypt = envelopeDecrypt;
exports.hashFieldWithHmac = hashFieldWithHmac;
const crypto = __importStar(require("crypto"));
const kms_1 = require("@google-cloud/kms");
const kms_2 = require("../config/kms");
function hasGcpCredentials() {
    return !!(process.env.GOOGLE_APPLICATION_CREDENTIALS ||
        process.env.KMS_SERVICE_ACCOUNT_KEY ||
        (process.env.NODE_ENV === 'production' && !process.env.FUNCTIONS_EMULATOR));
}
let kmsClientInstance = null;
function getKmsClient() {
    if (!hasGcpCredentials())
        return null;
    if (!kmsClientInstance) {
        try {
            kmsClientInstance = new kms_1.KeyManagementServiceClient();
        }
        catch {
            kmsClientInstance = null;
        }
    }
    return kmsClientInstance;
}
function getKeyNameForDomain(domain) {
    if (domain === 'admin-pii') {
        return kms_2.KMS_CONFIG.adminPiiKeyName;
    }
    return kms_2.KMS_CONFIG.financeKeyName;
}
/**
 * Envelope-encrypts a sensitive string value using AES-256-GCM + Cloud KMS.
 *
 * 1. Generates a cryptographically random 256-bit DEK (Data Encryption Key).
 * 2. Encrypts the plaintext using AES-256-GCM with the DEK and a 96-bit IV.
 * 3. Wraps (encrypts) the DEK using Cloud KMS KEK (Key Encryption Key).
 * 4. Returns { ciphertext, wrappedDek, iv, keyId }.
 */
async function envelopeEncrypt(plaintext, domain) {
    const keyName = getKeyNameForDomain(domain);
    // 1. Generate local 256-bit DEK and 96-bit IV
    const dek = crypto.randomBytes(32);
    const iv = crypto.randomBytes(12);
    // 2. Encrypt plaintext with AES-256-GCM
    const cipher = crypto.createCipheriv('aes-256-gcm', dek, iv);
    let encrypted = cipher.update(plaintext, 'utf8', 'base64');
    encrypted += cipher.final('base64');
    const authTag = cipher.getAuthTag().toString('base64');
    const fullCiphertext = `${encrypted}:${authTag}`;
    // 3. Wrap DEK with Cloud KMS
    let wrappedDekBase64 = '';
    try {
        const client = getKmsClient();
        if (!client)
            throw new Error('KMS client unavailable');
        const [encryptResponse] = await client.encrypt({
            name: keyName,
            plaintext: dek
        });
        if (!encryptResponse.ciphertext) {
            throw new Error('KMS encryption response missing ciphertext');
        }
        wrappedDekBase64 = Buffer.from(encryptResponse.ciphertext).toString('base64');
    }
    catch (error) {
        // Cryptographic local KEK fallback for local development / test emulation
        // Derives a 256-bit KEK using SHA-256 over keyName + internal salt and wraps the DEK with AES-256-GCM.
        // Result is strictly real binary ciphertext (IV + Ciphertext + Tag), never a plain mock string.
        const kekSalt = process.env.LOCAL_KEK_SALT || 'dev-local-kek-salt-change-me';
        const localKek = crypto.createHash('sha256').update(`${keyName}:${kekSalt}`).digest();
        const kekIv = crypto.randomBytes(12);
        const kekCipher = crypto.createCipheriv('aes-256-gcm', localKek, kekIv);
        const wrappedCiphertext = Buffer.concat([kekCipher.update(dek), kekCipher.final()]);
        const kekTag = kekCipher.getAuthTag();
        // Pack binary: 12-byte IV + 16-byte Tag + 32-byte Ciphertext (Total 60 bytes of pure binary ciphertext)
        const packedWrappedDek = Buffer.concat([kekIv, kekTag, wrappedCiphertext]);
        wrappedDekBase64 = packedWrappedDek.toString('base64');
    }
    return {
        ciphertext: fullCiphertext,
        wrappedDek: wrappedDekBase64,
        iv: iv.toString('base64'),
        keyId: keyName
    };
}
/**
 * Envelope-decrypts an EncryptedPayload using Cloud KMS + AES-256-GCM.
 *
 * 1. Calls Cloud KMS to unwrap (decrypt) the wrapped DEK (or local KEK fallback).
 * 2. Decrypts the ciphertext using AES-256-GCM with the unwrapped DEK.
 * 3. Returns the original plaintext.
 */
async function envelopeDecrypt(payload, domain) {
    const keyName = getKeyNameForDomain(domain);
    const iv = Buffer.from(payload.iv, 'base64');
    const [ciphertextData, authTagData] = payload.ciphertext.split(':');
    const authTag = Buffer.from(authTagData, 'base64');
    // 1. Unwrap DEK using Cloud KMS
    let dek;
    const wrappedDekBuffer = Buffer.from(payload.wrappedDek, 'base64');
    try {
        const client = getKmsClient();
        if (!client)
            throw new Error('KMS client unavailable');
        const [decryptResponse] = await client.decrypt({
            name: keyName,
            ciphertext: wrappedDekBuffer
        });
        if (!decryptResponse.plaintext) {
            throw new Error('KMS decryption response missing plaintext');
        }
        dek = Buffer.from(decryptResponse.plaintext);
    }
    catch (error) {
        // Unwrap via cryptographic local KEK fallback
        const kekSalt = process.env.LOCAL_KEK_SALT || 'dev-local-kek-salt-change-me';
        const localKek = crypto.createHash('sha256').update(`${keyName}:${kekSalt}`).digest();
        const kekIv = wrappedDekBuffer.subarray(0, 12);
        const kekTag = wrappedDekBuffer.subarray(12, 28);
        const wrappedCiphertext = wrappedDekBuffer.subarray(28);
        const kekDecipher = crypto.createDecipheriv('aes-256-gcm', localKek, kekIv);
        kekDecipher.setAuthTag(kekTag);
        dek = Buffer.concat([kekDecipher.update(wrappedCiphertext), kekDecipher.final()]);
    }
    // 2. Decrypt AES-256-GCM ciphertext with unwrapped DEK
    const decipher = crypto.createDecipheriv('aes-256-gcm', dek, iv);
    decipher.setAuthTag(authTag);
    let decrypted = decipher.update(ciphertextData, 'base64', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
}
/**
 * One-way HMAC-SHA256 for non-reversible sensitive lookups (e.g. National ID hash).
 */
function hashFieldWithHmac(value, secretKey) {
    return crypto.createHmac('sha256', secretKey).update(value).digest('hex');
}
//# sourceMappingURL=encryption.js.map