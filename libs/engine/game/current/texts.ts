/** What the player is told when a line is refused (merged into `say`, rules.ts). */
export const CURRENT_TEXTS: Record<string, string> = {
  wire_closed: "Les lignes électriques ne sont pas encore ouvertes : il te faut « {need} ».",
  wire_bad: "Tu ne peux pas tirer la ligne comme ça : elle suit les routes.",
  wire_no_way: "Aucune route ne va jusque-là.",
  mayor_do_wire: "Tirer la ligne électrique",
  wire_long: "La ligne est trop longue : fais-la en plusieurs fois.",
};
