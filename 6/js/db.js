const TABLES = ["products", "users", "sites", "lots", "requests", "events", "settings"];
let connection;

function open() {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("pin-dych-catalog", 2);
    let blocked = false;
    request.onupgradeneeded = () => {
      for (const name of TABLES) {
        if (!request.result.objectStoreNames.contains(name)) {
          request.result.createObjectStore(name, { keyPath: "id" });
        }
      }
    };
    request.onblocked = () => {
      blocked = true;
      reject(new Error("Для обновления базы закройте другие вкладки этого сайта и обновите страницу."));
    };
    request.onsuccess = () => {
      const database = request.result;
      if (blocked) {
        database.close();
        connection = undefined;
        return;
      }
      database.onversionchange = () => {
        database.close();
        connection = undefined;
      };
      resolve(database);
    };
    request.onerror = () => reject(request.error);
  });
  return connection;
}

function result(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function transaction(names, mode, run) {
  const database = await open();
  const tx = database.transaction(names, mode);
  const finished = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || new Error("Операция отменена."));
    tx.onerror = () => reject(tx.error || new Error("Ошибка базы данных."));
  });
  const store = name => tx.objectStore(name);
  const data = {
    all: name => result(store(name).getAll()),
    get: (name, id) => result(store(name).get(id)),
    put: (name, value) => result(store(name).put(value)),
    add: (name, value) => result(store(name).add(value)),
    remove: (name, id) => result(store(name).delete(id))
  };
  try {
    const output = await run(data);
    await finished;
    return output;
  } catch (error) {
    try { tx.abort(); } catch { /* The transaction has already ended. */ }
    await finished.catch(() => {});
    throw error;
  }
}

export function read(...names) {
  return transaction(names, "readonly", async data => {
    const values = await Promise.all(names.map(name => data.all(name)));
    return Object.fromEntries(names.map((name, index) => [name, values[index]]));
  });
}
