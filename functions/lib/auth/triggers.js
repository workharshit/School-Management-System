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
exports.onUserCreate = void 0;
const functions = __importStar(require("firebase-functions/v1"));
const admin = __importStar(require("firebase-admin"));
/**
 * Triggered automatically upon Firebase Auth user creation.
 * Provisions user profile in /users/{uid} with default roleId: null
 * awaiting SuperAdmin approval before granting access.
 */
exports.onUserCreate = functions.auth.user().onCreate(async (user) => {
    const db = admin.firestore();
    await db.collection('users').doc(user.uid).set({
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || 'New User',
        roleId: null,
        disabled: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    await db.collection('audit_logs').add({
        userId: user.uid,
        action: 'USER_REGISTERED',
        tableName: 'users',
        recordId: user.uid,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        metadata: {
            email: user.email,
            providerData: user.providerData
        }
    });
});
//# sourceMappingURL=triggers.js.map