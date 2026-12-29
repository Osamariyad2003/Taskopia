import type { AppState } from "./types";
import { SCHEMA_VERSION, STORAGE_KEY } from "./constants";

const DATABASE_NAME = "taskopia";
const DATABASE_VERSION = 1;
const OBJECT_STORE = "application-state";
export const STATE_SYNC_KEY = `${STORAGE_KEY}:sync`;

let useLocalStorage = typeof indexedDB === "undefined";

export function isPersistedAppState(value: unknown): value is AppState {
  return typeof value === "object"
    && value !== null
    && "schema_version" in value
    && value.schema_version === SCHEMA_VERSION;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is unavailable"));
      return;
    }

    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    let blocked = false;
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(OBJECT_STORE)) {
        request.result.createObjectStore(OBJECT_STORE);
      }
    };
    request.onblocked = () => {
      blocked = true;
      reject(new Error("Taskopia state database upgrade is blocked by another tab"));
    };
    request.onsuccess = () => {
      if (blocked) {
        request.result.close();
        return;
      }
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error || new Error("Could not open IndexedDB"));
  });
}

async function readDatabaseState(): Promise<unknown> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(OBJECT_STORE, "readonly");
    const request = transaction.objectStore(OBJECT_STORE).get(STORAGE_KEY);
    let result: unknown;

    request.onsuccess = () => {
      result = request.result;
    };
    transaction.oncomplete = () => {
      database.close();
      resolve(result);
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error || new Error("Could not read application state"));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error || new Error("Application-state read was aborted"));
    };
  });
}

async function writeDatabaseState(state: AppState): Promise<void> {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(OBJECT_STORE, "readwrite");
    transaction.objectStore(OBJECT_STORE).put(state, STORAGE_KEY);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error("Could not save application state"));
    transaction.onabort = () => reject(transaction.error || new Error("Application-state save was aborted"));
  }).finally(() => database.close());
}

function readLegacyState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isPersistedAppState(parsed) ? parsed : null;
  } catch (error) {
    console.warn("Could not read the previous Taskopia save.", error);
    return null;
  }
}

function clearLegacyState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.warn("Taskopia migrated the save but could not remove the legacy copy.", error);
  }
}

export async function readPersistedState(): Promise<AppState | null> {
  if (!useLocalStorage) {
    try {
      const stored = await readDatabaseState();
      if (isPersistedAppState(stored)) return stored;
    } catch (error) {
      useLocalStorage = true;
      console.warn("IndexedDB is unavailable; trying the previous local save.", error);
    }
  }

  const legacyState = readLegacyState();
  if (!legacyState) return null;

  if (!useLocalStorage) {
    try {
      await writeDatabaseState(legacyState);
      clearLegacyState();
    } catch (error) {
      useLocalStorage = true;
      console.error("Taskopia could not migrate the existing save to IndexedDB.", error);
    }
  }

  return legacyState;
}

export async function writePersistedState(state: AppState): Promise<void> {
  if (!useLocalStorage) {
    try {
      await writeDatabaseState(state);
      clearLegacyState();
      return;
    } catch (error) {
      useLocalStorage = true;
      console.error("IndexedDB save failed; falling back to localStorage.", error);
    }
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
