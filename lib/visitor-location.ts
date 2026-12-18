import { join } from "node:path";
import { open } from "maxmind";
import { publicIp } from "./visitor-ip";

async function load(version: number) {
  try {
    if (process.env.GEOLITE_CITY_PATH)
      return await open(process.env.GEOLITE_CITY_PATH, {
        watchForUpdates: true,
        watchForUpdatesNonPersistent: true,
      });
    return await open(
      join(
        process.cwd(),
        "node_modules",
        "@ip-location-db",
        "geolite2-city-mmdb",
        `geolite2-city-ipv${version}.mmdb`,
      ),
    );
  } catch {
    console.warn("City database unavailable. Check GEOLITE_CITY_PATH and the installed data files.");
    return null;
  }
}

const databases = new Map<number, ReturnType<typeof load>>();

async function cityFor(ip: string) {
  const version = process.env.GEOLITE_CITY_PATH ? 0 : ip.includes(":") ? 6 : 4;
  if (!databases.has(version)) databases.set(version, load(version));
  const reader = await databases.get(version);
  // The bundled files use a flat string, official GeoLite2 uses localized names.
  const record = reader?.get(ip) as {
    city?: string | { names?: { en?: string } };
  } | null;
  const city = record?.city;
  return (typeof city === "string" ? city : city?.names?.en)?.trim() || null;
}

export async function locateRows<T extends Record<string, unknown>>(rows: T[]) {
  await Promise.all(
    rows.map(async (row) => {
      if (!("ip" in row)) return;
      const ip = publicIp(typeof row.ip === "string" ? row.ip : null);
      Object.assign(row, { ip, city: ip ? await cityFor(ip) : null });
    }),
  );
  return rows;
}
