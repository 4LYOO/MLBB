/**
 * Nettoie une description de compétence venue d'un wiki (via mlbb.io) :
 *  - retire « Main article: … » et les étiquettes collées au début (« BurstBane… », « DebuffEach… ») ;
 *  - coupe les sections annexes (« Icon variants », « Notes », « Stack scaling ») ;
 *  - retire les notes d'édition entre crochets ([skill duration needed], [speed unknown]…) ;
 *  - remet les espaces manquants après les points.
 */
const TYPE_WORDS = ["Buff", "Debuff", "Burst", "Dew", "CC", "Heal", "Mobility", "Damage", "Crowd Control", "Chase", "Regen", "Speed Up", "Reap", "AoE", "Finisher", "Charge"];

export function tidySkill(raw: string | null | undefined, skillName?: string): string {
  let d = String(raw ?? "").replace(/\s+/g, " ").trim();
  if (!d) return d;
  if (d.startsWith("Main article:")) {
    d = d.slice("Main article:".length).trim();
    if (skillName && d.startsWith(skillName)) d = d.slice(skillName.length).trim();
  }
  // Étiquettes de type collées au premier mot (« DewBuffDew's », « BurstBane », « DebuffEach »)
  let changed = true;
  while (changed) {
    changed = false;
    for (const w of TYPE_WORDS)
      if (d.startsWith(w) && /^[A-Z]/.test(d.slice(w.length))) {
        d = d.slice(w.length);
        changed = true;
      }
  }
  d = d.split(/\s(?:Icon variants|Notes|Stack scaling|Property|Trivia)\b/)[0];
  d = d.replace(/\[[^\]]*(?:needed|unknown|clarification|citation)[^\]]*\]/gi, "");
  d = d.replace(/\.(?=[A-Z])/g, ". ").replace(/\s{2,}/g, " ").trim();
  return d;
}
