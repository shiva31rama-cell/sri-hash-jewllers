export async function onRequest({ request, env, params }) {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed",{status:405,headers:{Allow:"GET, HEAD"}});
  const raw = Array.isArray(params.path) ? params.path.join("/") : String(params.path || "");
  const key = raw.split("/").filter(Boolean).join("/");
  if (!key || key.includes("..") || key.startsWith("/")) return new Response("Not found",{status:404});
  const object = await env.MEDIA.get(key);
  if (!object) return new Response("Not found",{status:404});
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag",object.httpEtag);
  headers.set("cache-control","public, max-age=86400");
  headers.set("x-content-type-options","nosniff");
  if (request.method === "HEAD") return new Response(null,{headers});
  return new Response(object.body,{headers});
}
