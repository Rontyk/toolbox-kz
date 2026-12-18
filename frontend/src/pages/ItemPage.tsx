import { Link, useParams } from "react-router";
import { Availability } from "../components/ItemCard";
import { RentPanel } from "../components/RentPanel";
import { Steps } from "../components/Steps";
import { ToolIcon } from "../components/ToolIcon";
import { Status } from "../components/ui";
import { useApi } from "../lib/api";
import type { ItemDetails } from "../types";

export function ItemPage() {
  const { id } = useParams();
  const { data, error, reload } = useApi<ItemDetails>(`/items/${id}`);
  if (!data) return <Status error={error} />;
  const { item } = data;
  return (
    <>
      <Link to={`/catalog?${new URLSearchParams({ category: item.category })}`}>{item.category}</Link>
      <div className="item">
        <div className="about">
          <div className="stack head">
            <h1>{item.name}</h1>
            <Availability count={item.availableCount} />
            <ToolIcon name={item.icon} />
            <p>{item.description}</p>
          </div>
          <div className="more">
            <h2>Состояние и комплект</h2>
            <dl className="kit">
              <dt>Состояние</dt>
              <dd>{item.condition || "не указано"}</dd>
              <dt>В комплекте</dt>
              <dd>{item.accessories || "не указано"}</dd>
            </dl>
            <p className="small muted" style={{ marginTop: 14 }}>
              Проверьте комплект при получении. Если чего-то нет, сразу напишите в поддержку.
            </p>
          </div>
        </div>
        <RentPanel details={data} reload={reload} />
      </div>
      <section>
        <div className="title">
          <h2>Как это работает</h2>
        </div>
        <Steps />
      </section>
    </>
  );
}
