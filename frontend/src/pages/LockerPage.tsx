import { Link, useParams } from "react-router";
import { LockerDoors } from "../components/LockerDoors";
import { Status } from "../components/ui";
import { useApi } from "../lib/api";
import type { LockerDetails } from "../types";

export function LockerPage() {
  const { id } = useParams();
  const { data, error } = useApi<LockerDetails>(`/lockers/${id}`);
  if (!data) return <Status error={error} />;
  const free = data.cells.filter(c => c.item && c.status === "AVAILABLE").length;
  return (
    <div className="stack">
      <Link to="/lockers">Все постоматы</Link>
      <h1>{data.name}</h1>
      <p>
        {data.city}, {data.address}
      </p>
      <p className="muted">Нажмите на белую дверцу, чтобы взять предмет.</p>
      <LockerDoors
        cells={data.cells}
        top={
          <>
            <b>{data.name}</b>
            <span className="small">Свободно {free}</span>
          </>
        }
      />
    </div>
  );
}
