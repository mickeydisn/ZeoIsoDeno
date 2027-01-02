/** The texts of the storage and of the exchanges, used when a rules file lacks them. A leaf. */

export const STORE_TEXTS: Record<string, string> = {
  stacks_too_many: "Pas assez de piles : {n} en tout.",
  stacks_age: "Pas assez de places pour l'âge {age} : {n} piles en tout.",
  store_no_age: "{item} : aucune place pour l'âge {age} ici. Il faut : {build}.",
  store_age_full: "{build} : les places de l'âge {age} sont pleines ({item}).",
  store_no_kind: "{item} : aucune réserve ici ne le prend. Il faut : {build}.",
  store_kind_full: "{item} : les places sont pleines. Il en faut encore : {build}.",
};

export const FLOW_TEXTS: Record<string, string> = {
  ui_flow: "Échanges",
  ui_flow_normal: "Normal",
  ui_flow_in: "Importer",
  ui_flow_out: "Exporter",
  ui_flow_normal_tip: "Ne demande rien, mais donne à une réserve qui importe et reçoit d'une réserve qui exporte.",
  ui_flow_in_tip: "Les porteurs vont chercher dans les autres réserves ce qu'elle accepte.",
  ui_flow_out_tip: "Les porteurs envoient ce qu'elle contient vers les autres réserves.",
  ui_flow_no_carrier: "Importer et exporter demandent un relais avec des porteurs, relié par un chemin.",
};
