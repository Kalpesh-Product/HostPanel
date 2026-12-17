export type TenantTicketDraft = {
  form: {
    title: string;
    description: string;
    priority: string;
    category: string;
    department: string;
  };
  files: File[];
  savedAt: string;
};

const STORE = 'drafts';

function openDraftDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('hostpanel-tenant-ticket-drafts', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function readTenantTicketDraft(key: string): Promise<TenantTicketDraft | null> {
  const database = await openDraftDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction(STORE).objectStore(STORE).get(key);
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

export async function writeTenantTicketDraft(key: string, draft: TenantTicketDraft): Promise<void> {
  const database = await openDraftDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE, 'readwrite');
      transaction.objectStore(STORE).put(draft, key);
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export async function removeTenantTicketDraft(key: string, savedAt: string): Promise<TenantTicketDraft | null> {
  const database = await openDraftDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, 'readwrite');
      const store = transaction.objectStore(STORE);
      const request = store.get(key);
      let remainingDraft: TenantTicketDraft | null = null;
      // A save in another tab may have replaced the draft while this tab was editing it.
      request.onsuccess = () => {
        const current: TenantTicketDraft | undefined = request.result;
        if (current?.savedAt === savedAt) store.delete(key);
        else remainingDraft = current ?? null;
      };
      transaction.oncomplete = () => resolve(remainingDraft);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}
