let pending: Promise<CryptoKeyPair> | undefined;
export function device() {
  return pending ??= openKey();
}

async function openKey(): Promise<CryptoKeyPair> {
  const candidate = await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
  return new Promise((resolve,reject) => {
    const request = indexedDB.open('mover-device',1);
    request.onupgradeneeded = () => request.result.createObjectStore('keys');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('keys','readwrite');
      const store = tx.objectStore('keys');
      const read = store.get('owner');
      read.onsuccess = () => { if (!read.result) store.add(candidate,'owner'); };
      tx.oncomplete = () => { db.close(); resolve(read.result || candidate); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

export async function fingerprint(pair:CryptoKeyPair) {
  const der = await crypto.subtle.exportKey('spki',pair.publicKey);
  const hash = await crypto.subtle.digest('SHA-256',der);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2,'0')).join('');
}

const base64 = (bytes:ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
export async function sign(pair:CryptoKeyPair, operation:object) {
  const payload = JSON.stringify({audience:'mover-device-v1',request_id:crypto.randomUUID(),
    issued:Math.floor(Date.now()/1000),operation});
  const sig = await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,new TextEncoder().encode(payload));
  return {key:base64(await crypto.subtle.exportKey('spki',pair.publicKey)),payload,signature:base64(sig)};
}
