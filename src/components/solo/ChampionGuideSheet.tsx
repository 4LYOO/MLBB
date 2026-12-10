"use client";
/**
 * FICHE CHAMPION (plein écran) — tout pour progresser sur un héros que tu joues :
 * tes chiffres, quand le prendre / l'éviter, contre qui, avec qui, comment le jouer,
 * build et emblème vérifiés, items selon leur compo, compétences, tes notes et des vidéos.
 */
import { useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ExternalLink, PlayCircle } from "lucide-react";
import { AVerifier, HeroAvatar, TierBadge } from "@/components/ui";
import { Sheet } from "@/components/ui/Sheet";
import { EmblemChip, SpellChip, TalentList } from "@/components/ui/GameBits";
import { ItemIcon } from "@/components/hero/ItemRow";
import { TagChips } from "@/components/rush/TagPicker";
import { personal, poolOf, usePersonal, type Player } from "@/lib/client/store";
import { bestEmblem, communityBuild } from "@/lib/data/views";
import { editorialVariants } from "@/lib/engine/builds";
import { championGuide, type GuideEntry } from "@/lib/engine/guide";
import { tagStats } from "@/lib/engine/rush";
import { COACHING_ROLES, texteDe } from "@/data/reference/coaching";
import { itemFr } from "@/data/reference/items";
import { LANE_FR, type Hero, type Lane } from "@/lib/domain";
import { useGuideContext } from "./useGuideContext";

const pct = (v: number) => `${v.toFixed(1).replace(".", ",")} %`;

function Block({ title, children, tone }: { title: string; children: React.ReactNode; tone?: "good" | "bad" | "gold" }) {
  return (
    <section className={clsx("card space-y-2 p-3", tone === "good" && "border-good/30", tone === "bad" && "border-bad/30", tone === "gold" && "border-gold/30")}>
      <p className={clsx("label mb-0", tone === "good" && "text-good", tone === "bad" && "text-bad", tone === "gold" && "text-gold")}>{title}</p>
      {children}
    </section>
  );
}

function HeroList({ list, empty }: { list: GuideEntry[]; empty: string }) {
  if (!list.length) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-2">
      {list.map((x) => (
        <li key={x.hero.slug} className="flex gap-2.5">
          <Link href={`/heros/${x.hero.slug}`} className="shrink-0">
            <HeroAvatar hero={x.hero} size={34} />
          </Link>
          <span className="min-w-0 text-sm">
            <b>{x.hero.name}</b>
            {x.text && <span className="block text-xs leading-snug text-ink-2">{x.text}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ChampionGuideSheet({ hero, who, onClose }: { hero: Hero; who: Player["id"]; onClose: () => void }) {
  const g = useGuideContext();
  const me = usePersonal();
  const player = me.players.find((p) => p.id === who)!;
  const partner = me.players.find((p) => p.id !== who)!;
  const guide = useMemo(() => championGuide(hero, { ...g, partnerPool: poolOf(partner) }), [hero, g, partner]);
  const [note, setNote] = useState(player.notesHeros?.[hero.slug] ?? "");

  // Tes chiffres : journal de l'appli + profil du jeu (saison / toutes saisons)
  const games = me.matches.filter((m) => (m.player ?? "moi") === who && m.hero === hero.slug);
  const wins = games.filter((m) => m.result === "win").length;
  const kdaGames = games.filter((m) => !m.sansKda);
  const kda = kdaGames.length ? kdaGames.reduce((s, m) => s + (m.kills + m.assists) / Math.max(1, m.deaths), 0) / kdaGames.length : null;
  const season = player.heroStatsSaison?.[hero.slug];
  const total = player.heroStats?.[hero.slug];
  const tags = tagStats(games);

  // Build et emblème vérifiés
  const cb = communityBuild(g.model, hero);
  const build = cb?.check.ok ? cb.build.items : (editorialVariants(hero)[0]?.items ?? []);
  const emb = hero.profile ? bestEmblem(g.model, hero) : null;
  const spell = g.model.details.get(hero.slug)?.extras?.battleSpellConsensus?.primary?.name ?? null;
  const skills = g.model.details.get(hero.slug)?.skills ?? [];

  // Lane jouée par ce joueur pour ce héros (pool), sinon lane principale du héros
  const lane = ((Object.entries(player.pool) as [Lane, string[]][]).find(([, s]) => s.includes(hero.slug))?.[0] ?? (hero.lanes[0] as Lane)) || null;
  const role = COACHING_ROLES.find((r) => r.id === lane);

  return (
    <Sheet
      title={`${hero.name} · ${player.nom}`}
      onClose={() => {
        if (note !== (player.notesHeros?.[hero.slug] ?? "")) personal.setHeroNote(who, hero.slug, note);
        onClose();
      }}
    >
      {/* En-tête */}
      <div className="flex items-center gap-3">
        <HeroAvatar hero={hero} size={72} />
        <div className="min-w-0 flex-1">
          <p className="h-display text-2xl">{hero.name}</p>
          <p className="text-xs text-muted">
            {guide.lanes.map((l) => LANE_FR[l]).join(" · ")} · fort en {guide.phase.toLowerCase()} · difficulté {hero.difficulty ?? "?"}/3
          </p>
          {guide.stat && (
            <p className="text-xs text-ink-2">
              Mythical Glory+ : {pct(guide.stat.winRate)} de victoires · pick {pct(guide.stat.pickRate)} · ban {pct(guide.stat.banRate)}
            </p>
          )}
        </div>
        <TierBadge tier={guide.tier} size="lg" />
      </div>

      {/* Tes chiffres */}
      <Block title="Tes chiffres">
        <div className="grid grid-cols-3 gap-2 text-center text-sm">
          <div>
            <p className="text-xl font-bold tabular-nums">{season?.matches ?? "—"}</p>
            <p className="text-[11px] text-muted">parties (saison)</p>
            {season?.winRate != null && <p className={clsx("text-xs font-semibold", season.winRate >= 55 ? "text-good" : season.winRate < 48 ? "text-bad" : "")}>{pct(season.winRate)}</p>}
          </div>
          <div>
            <p className="text-xl font-bold tabular-nums">{total?.matches ?? "—"}</p>
            <p className="text-[11px] text-muted">parties (total)</p>
            {total?.winRate != null && <p className="text-xs font-semibold">{pct(total.winRate)}</p>}
          </div>
          <div>
            <p className="text-xl font-bold tabular-nums">{games.length || "—"}</p>
            <p className="text-[11px] text-muted">dans le journal</p>
            {games.length > 0 && <p className="text-xs font-semibold">{Math.round((wins / games.length) * 100)} %{kda != null && ` · KDA ${kda.toFixed(1).replace(".", ",")}`}</p>}
          </div>
        </div>
        {tags.length > 0 && (
          <div className="space-y-1">
            {tags.slice(0, 4).map((t) => (
              <p key={t.tag.id} className="flex items-center gap-2 text-xs">
                <TagChips tags={[t.tag.id]} /> {t.games} partie(s), {Math.round(t.winRate)} % de victoires
              </p>
            ))}
          </div>
        )}
        {!season && !total && !games.length && <p className="text-xs text-muted">Importe tes « Héros favoris » (onglet Stats) ou enregistre tes parties pour suivre ta progression sur ce héros.</p>}
      </Block>

      {/* Quand le prendre / l'éviter */}
      <Block title="Quand le prendre" tone="good">
        <ul className="list-disc space-y-1 pl-5 text-sm text-ink-2">
          {guide.pickWhen.map((t) => (
            <li key={t}>{t}</li>
          ))}
          {!guide.pickWhen.length && <li>Héros polyvalent : prends-le quand ton équipe a besoin de son rôle ({guide.lanes.map((l) => LANE_FR[l]).join(", ")}).</li>}
        </ul>
        {guide.strengths.length > 0 && <p className="text-xs text-good">Forces : {guide.strengths.join(" · ")}</p>}
      </Block>
      <Block title="À éviter quand" tone="bad">
        <ul className="list-disc space-y-1 pl-5 text-sm text-ink-2">
          {guide.avoidWhen.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        {guide.weaknesses.length > 0 && <p className="text-xs text-bad">Faiblesses : {guide.weaknesses.join(" · ")}</p>}
      </Block>

      {/* Contre qui, avec qui */}
      <Block title="Fort contre" tone="good">
        <HeroList list={guide.goodAgainst} empty="Pas d'avantage net contre les héros de la méta." />
      </Block>
      <Block title="Contré par (à bannir ou à éviter)" tone="bad">
        <HeroList list={guide.badAgainst} empty="Pas de counter net dans la méta actuelle." />
      </Block>
      <Block title="Bon avec">
        {guide.partnerBest.length > 0 && (
          <div className="mb-2 rounded-2xl border border-[#e66767]/30 bg-[#e66767]/10 p-2">
            <p className="mb-1 text-xs font-bold text-[#e66767]">Avec les héros de {partner.nom}</p>
            <HeroList list={guide.partnerBest} empty="" />
          </div>
        )}
        <HeroList list={guide.bestWith} empty="Pas de synergie marquée." />
      </Block>

      {/* Comment le jouer */}
      <Block title="Comment le jouer" tone="gold">
        <ul className="list-disc space-y-1 pl-5 text-sm text-ink-2">
          {guide.howTo.map((t) => (
            <li key={t}>{t}</li>
          ))}
          {role &&
            [role.sections.early[0], role.sections.mid[0], role.sections.late[0]].filter(Boolean).map((p, i) => (
              <li key={i}>
                <b>{["Early", "Mid", "Late"][i]} :</b> {texteDe(p)}
              </li>
            ))}
        </ul>
        {lane && (
          <Link href={`/coaching/${lane}`} className="text-xs text-primary">
            Coaching complet {LANE_FR[lane]} →
          </Link>
        )}
      </Block>

      {/* Build, emblème, sort */}
      <Block title={`Build ${cb?.check.ok ? "(communauté mlbb.io, vérifié)" : "(modèle de l'appli)"}`}>
        <div className="grid grid-cols-3 gap-2">
          {build.map((s) => {
            const it = g.model.items.find((i) => i.slug === s);
            return (
              <div key={s} className="flex flex-col items-center gap-1 text-center text-[11px] leading-tight">
                {it ? <ItemIcon item={it} size={40} /> : null}
                {it?.name ?? s}
              </div>
            );
          })}
        </div>
        {emb && (
          <div className="text-sm">
            <EmblemChip name={emb.emblem} /> {emb.source === "editorial" && <AVerifier />}
            <span className="mt-1 block">
              <TalentList names={emb.talents} size={20} />
            </span>
          </div>
        )}
        {spell && (
          <p className="text-sm">
            Sort le plus joué : <SpellChip slugOrName={spell} size={22} />
          </p>
        )}
        {role && role.sections.builds.situationnels.length > 0 && (
          <div>
            <p className="label">Selon leur compo</p>
            <ul className="space-y-1.5">
              {role.sections.builds.situationnels.map((x) => (
                <li key={x.contre} className="text-xs">
                  <b>Contre {x.contre} :</b> <span className="text-gold">{x.items.map(itemFr).join(" · ")}</span>
                  <span className="block text-muted">{x.quand}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Block>

      {/* Compétences */}
      {skills.length > 0 && (
        <Block title="Compétences">
          <ul className="space-y-1.5 text-sm">
            {skills.map((s) => (
              <li key={s.key + s.name}>
                <b>{s.name}</b> <span className="text-xs text-muted">({s.key}{s.cooldown ? ` · recharge ${s.cooldown}` : ""})</span>
              </li>
            ))}
          </ul>
          <Link href={`/heros/${hero.slug}`} className="text-xs text-primary">
            Descriptions complètes sur la fiche héros →
          </Link>
        </Block>
      )}

      {/* Notes perso */}
      <Block title="Mes notes">
        <textarea
          className="input min-h-24 resize-none py-2"
          placeholder={`Ce que tu retiens sur ${hero.name} : combos, erreurs à éviter, matchups difficiles…`}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => personal.setHeroNote(who, hero.slug, note)}
        />
      </Block>

      {/* Vidéos */}
      <Block title="Apprendre en vidéo">
        <ul className="space-y-1.5">
          {guide.videos.map((v) => (
            <li key={v.url}>
              <a href={v.url} target="_blank" rel="noreferrer" className="flex min-h-10 items-center gap-2 text-sm text-primary">
                <PlayCircle size={18} className="shrink-0" /> {v.label} <ExternalLink size={12} className="text-muted" />
              </a>
            </li>
          ))}
        </ul>
        <p className="text-[11px] text-muted">Recherches YouTube : choisis les vidéos récentes (patch actuel).</p>
      </Block>
    </Sheet>
  );
}
