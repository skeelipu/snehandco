// Stand-in for @netlify/blobs on Cloudflare D1.
import { env } from 'cloudflare:workers';
export function getStore({ name }) {
  const q = (sql, ...a) => env.DB.prepare(sql).bind(name, ...a);
  const set = (k, v) => q('INSERT OR REPLACE INTO kv (store,key,value) VALUES (?,?,?)', k, v).run();
  return {
    set,
    setJSON: (k, v) => set(k, JSON.stringify(v)),
    async get(k, o) {
      const v = await q('SELECT value FROM kv WHERE store=? AND key=?', k).first('value');
      return v !== null && o?.type === 'json' ? JSON.parse(v) : v;
    },
    async *list({ prefix = '' }) {
      const { results } = await q('SELECT key FROM kv WHERE store=? AND substr(key,1,length(?))=?', prefix, prefix).all();
      yield { blobs: results };
    },
  };
}
