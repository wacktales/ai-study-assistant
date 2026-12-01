import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";

const DB_NAME = "studyflow_materials_blobs_v1";
const STORE_NAME = "files";

function openBlobDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open IndexedDB"));
  });
}

export async function saveLocalFileBlob(materialId: string, file: Blob): Promise<void> {
  const db = await openBlobDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(file, materialId);
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error("Failed to store file locally"));
    });
  } finally {
    db.close();
  }
}

export async function getLocalFileBlob(materialId: string): Promise<Blob | null> {
  try {
    const db = await openBlobDb();
    const result = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(materialId);
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error("Failed to read local file"));
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function deleteLocalFileBlob(materialId: string): Promise<void> {
  try {
    const db = await openBlobDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(materialId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Failed to delete local file"));
    });
    db.close();
  } catch {
    // Ignore cleanup errors outside browser IndexedDB
  }
}

export async function uploadMaterialToPrivateStorage(
  materialId: string,
  file: File,
): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${user.id}/${materialId}/${safeName}`;
  const { error } = await supabase.storage
    .from("study-materials")
    .upload(path, file, { upsert: true, contentType: file.type || undefined });
  if (error) {
    throw new Error(`Storage upload failed: ${error.message}`);
  }
  return path;
}

export async function getPrivateMaterialSignedUrl(
  storagePath: string,
): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = createClient();
  const { data, error } = await supabase.storage
    .from("study-materials")
    .createSignedUrl(storagePath, 300);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function deletePrivateMaterialObject(
  storagePath: string | null,
): Promise<void> {
  if (!storagePath || !isSupabaseConfigured()) return;
  const supabase = createClient();
  await supabase.storage.from("study-materials").remove([storagePath]);
}
