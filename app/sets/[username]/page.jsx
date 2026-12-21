"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import CoinCell from "../../../components/CoinCell";
import TableScrollWrapper from "../../../components/TableScrollWrapper";
import ReportButton from "../../../components/ReportButton";
import { supabase } from "../../../lib/supabaseClient";
import { COIN_IMAGES_BASE } from "../../../lib/constants";
import { getProfileByUsername, getOwnedPieces } from "../../../lib/collectionData";

const VALUES = ["1c", "2c", "5c", "10c", "20c", "50c", "1e", "2e"];

export default function PublicSetsPage() {
  const { username } = useParams();
  const [status, setStatus] = useState("loading"); // loading | not-found | private | ok
  const [sortMode, setSortMode] = useState("alpha"); // "alpha" | "chrono"
  const [owned, setOwned] = useState({});
  const [series, setSeries] = useState([]);

  useEffect(() => {
    (async () => {
      const profile = await getProfileByUsername(username);
      if (!profile) return setStatus("not-found");
      if (!profile.is_public) return setStatus("private");

      const { data, error } = await supabase
        .from("coin_series")
        .select(`
          id, label, sort_order, start_year,
          countries ( name, slug, iso_code, sort_order ),
          pieces ( id, value, image_url, description )
        `)
        .order("sort_order");

      if (error) {
        console.error(error);
        setStatus("not-found");
        return;
      }

      const formatted = (data ?? []).map((s) => ({
        id: s.id,
        country: s.countries?.name ?? "?",
        countrySortOrder: s.countries?.sort_order ?? 0,
        startYear: s.start_year,
        label: s.label,
        isoCode: s.countries?.iso_code?.toLowerCase(),
        pieces: Object.fromEntries((s.pieces ?? []).map((p) => [p.value, p])),
      }));
      setSeries(formatted);

      setOwned(await getOwnedPieces(profile.user_id));
      setStatus("ok");
    })();
  }, [username]);

  const sortedSeries = useMemo(() => {
    const copy = [...series];
    if (sortMode === "chrono") {
      copy.sort((a, b) => a.startYear - b.startYear || a.country.localeCompare(b.country, "fr") || a.id - b.id);
    } else {
      copy.sort((a, b) => a.countrySortOrder - b.countrySortOrder || a.id - b.id);
    }
    return copy;
  }, [series, sortMode]);

  if (status === "loading") return <p>Chargement…</p>;
  if (status === "not-found") return <p>Aucun utilisateur avec le pseudo « {username} ».</p>;
  if (status === "private") return <p>Cette collection n'est pas publique.</p>;

  return (
    <div>
      <h1>Collection de {username}</h1>
      <p style={{ color: "var(--text-muted)" }}>
        Vue en lecture seule — partagez ce lien : <code>/sets/{username}</code>
      </p>
      <ReportButton username={username} />

      <div style={{ margin: "12px 0" }}>
        <label style={{ fontSize: 14 }}>
          Trier par :{" "}
          <select value={sortMode} onChange={(e) => setSortMode(e.target.value)} style={{ padding: 4 }}>
            <option value="alpha">Pays (ordre alphabétique)</option>
            <option value="chrono">Année d'édition (ordre chronologique)</option>
          </select>
        </label>
      </div>

      <TableScrollWrapper
        tableClassName="sets-table"
        headerRow={
          <>
            <th style={{ textAlign: "left" }}>Pays</th>
            {VALUES.map((v) => (
              <th key={v} className="coin-col">
                <img className="header-coin-img" src={`${COIN_IMAGES_BASE}/headers/${v}.webp`} alt={v} title={v} />
              </th>
            ))}
          </>
        }
      >
        {sortedSeries.map((serie) => (
          <tr key={serie.id}>
            <td style={{ whiteSpace: "nowrap" }}>
              <div className="country-cell">
                <span>
                  {serie.isoCode && (
                    <img
                      src={`https://flagcdn.com/w40/${serie.isoCode}.png`}
                      alt=""
                      width={20}
                      style={{ verticalAlign: "middle", marginRight: 6 }}
                    />
                  )}
                  {serie.country}
                </span>
                <span className="series-label">{serie.label}</span>
              </div>
            </td>
            {VALUES.map((v) => {
              const piece = serie.pieces[v];
              return (
                <td key={v} className="coin-col">
                  {piece ? (
                    <CoinCell
                      imageUrl={piece.image_url}
                      alt={`${v} ${serie.country}`}
                      info={piece.description ? { description: piece.description } : undefined}
                      owned={!!owned[piece.id]}
                    />
                  ) : (
                    <span style={{ color: "var(--text-muted)" }}>—</span>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </TableScrollWrapper>
    </div>
  );
}
