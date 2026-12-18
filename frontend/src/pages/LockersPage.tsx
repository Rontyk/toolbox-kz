import { Link } from "react-router";
import { Status } from "../components/ui";
import { useApi } from "../lib/api";
import { plural } from "../lib/format";
import type { Locker } from "../types";

export function LockersPage() {
  const { data, error } = useApi<Locker[]>("/lockers");
  if (!data) return <Status error={error} />;
  return (
    <>
      <h1>Постоматы</h1>
      {[...new Set(data.map(l => l.city))].map(city => (
        <div key={city} className="block">
          <h2>{city}</h2>
          <div className="places">
            {data
              .filter(l => l.city === city)
              .map(l => (
                <div key={l.id} className="place">
                  <h3>
                    <Link to={`/locker/${l.id}`}>{l.name}</Link>
                  </h3>
                  <p className="muted">{l.address}</p>
                  <span className={`state ${l.availableItems ? "" : "off"}`}>
                    {l.availableItems
                      ? plural(l.availableItems, "предмет свободен", "предмета свободно", "предметов свободно")
                      : "Всё на руках"}
                  </span>
                  <div className="row">
                    <Link className="btn small" to={`/locker/${l.id}`}>
                      Открыть
                    </Link>
                    {l.lat !== null && l.lng !== null && (
                      <a
                        className="btn quiet small"
                        target="_blank"
                        rel="noopener"
                        href={`https://www.openstreetmap.org/?mlat=${l.lat}&mlon=${l.lng}#map=17/${l.lat}/${l.lng}`}
                      >
                        На карте
                      </a>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      ))}
    </>
  );
}
