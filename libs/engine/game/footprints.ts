/**
 * The tiles a building takes on the ground, by its `building` (the look's id), for what has no 3D: the
 * robot player, a plan. The 3D has the same sizes in iso-game/3d/placeableData.ts; its test
 * tests/footprints_test.ts fails when the two differ.
 */
const by = (w: number, h: number, ids: string) => ids.split(" ").map((id) => [id, { w, h }] as const);

const SIZES = new Map<string, { w: number; h: number }>([
  ...by(3, 3, "cabane_peche chantier_naval"),
  ...by(5, 5, "totem_square totem_square_timber totem_square_brick totem_square_stone"),
  ...by(2, 2, "totem_small totem_small_timber totem_small_brick totem_small_stone"),
  ...by(1, 1, "totem_props totem_props_timber totem_props_brick totem_props_stone"),
  ...by(2, 2, "ponton quai_pierre"),
  ...by(0, 0, "rondins_sieges panier meule porte_lances fusee charrette peniche radeau pirogue barque_peche voilier vapeur cargo robot_porteur avion"),
  ...by(3, 3, "immeuble_a immeuble_b immeuble_c immeuble_d immeuble_e immeuble_coin"),
  ...by(2, 2, "fontaine_paris caleche"),
  ...by(1, 1, "kiosque colonne_affiches cafe_terrasse"),
  ...by(1, 1, "bras_mecanique pierre_plate feu_de_camp tas_de_bois epave_piece mur_age1 mur_age2 mur_age3 mur_age4 mur_age5 torchere poteau lampadaire"),
  ...by(2, 2, "hutte poste_cueilleur poste_pierres poste_fibres totem_clan chantier hutte_tipi hutte_mammouth capsule relais bas_fourneau four_briques fosse_goudron cueilleur_lin resinier mortier cueilleur_ble bas_fourneau_cuivre tour_guet ruine grotte maison_brique fabrique_encre bureau_depeches immeuble carriere_selenite drapeau_lune poste_corail four_chaux drapeau_ocean"),
  ...by(2, 3, "cabane_a roue_eau"),
  ...by(3, 3, "hutte_chef four_lentilles cordier charpentier tailleur graveur grenier mine_fer mine_charbon cabane_b metier_tisser glaisiere ecole alchimiste forge charpenterie maison_colombages four_pain beffroi mine_cuivre papeterie relieur lavoir_sable saunerie verrerie acierie moulin_vent observatoire poulieur boussolier caisserie cartographe fromagerie verger conserverie_gres phare taillerie_engrenages tuyauterie chaudronnerie atelier_machines bureau_dessin machine_vapeur fonderie_vapeur scierie_vapeur laminoir chantier_traverses wagonnerie atelier_locomotives ferblanterie conserverie moulin_vapeur trefilerie aimanterie atelier_dynamos serre_cristaux lamperie fabrique_batteries laboratoire_radio studio chambre_froide puits_petrole raffinerie plasturgie four_alliages usine_circuits centre_calcul atelier_coques atelier_moteurs usine_rations usine_carburant champ_solaire base_robots"),
  ...by(4, 4, "grande_halle entrepot entrepot_tri port caravanserail grande_forge gare centrale antenne"),
  ...by(1, 1, "bourgade_well bourgade_fence bourgade_gate bourgade_scarecrow bourgade_load_crate bourgade_load_sacks bourgade_load_cask"),
  ...by(2, 1, "bourgade_stall bourgade_nets"),
  ...by(2, 2, "bourgade_quay bourgade_crane"),
  // the decor sold by the unit
  ...by(1, 1, "deco_bol_feu deco_lanterne_mine deco_lanterne_bois deco_brasero deco_lanterne_bourg deco_lanterne_fer deco_vasque_feu deco_reverbere deco_reverbere_double deco_lampe_atelier deco_globes deco_lampe_quai deco_anneaux deco_mat_globe deco_mat_blanc deco_balise deco_cristaux deco_cristal_rouge deco_cristal_orange deco_cristal_jaune deco_cristal_vert deco_cristal_turquoise deco_cristal_bleu deco_cristal_violet deco_cristal_rose deco_cristal_blanc deco_banc_fleuri deco_banc_pot deco_banc_pierre deco_banc_vert deco_banc_abri deco_banc_blanc deco_rochers deco_buisson deco_pot_fleurs deco_massif_bleu deco_massif_clair deco_massif_rouge deco_lavande deco_topiaire deco_haie deco_rosier deco_vasque_fleurs deco_parterre deco_oranger deco_arbre_brique deco_palmier deco_arbre_blanc deco_totem deco_pierres_levees deco_statue_livre deco_statue_savant deco_colonne deco_fontaine_mur deco_puits_pierre deco_fontaine_fleurs deco_fontaine_blanche deco_tambour deco_mortier deco_buches deco_tonneaux deco_wagonnet deco_globe deco_lunette deco_livres deco_charrette deco_panneaux deco_fusee deco_drapeau deco_planete deco_cones"),
  ...by(5, 5, "viaduc aeroport pas_de_tir"),
]);

/** Its width and height in tiles, or undefined when nothing is known of it (0 x 0: a small thing without tiles). */
export const footprintOf = (building: string): { w: number; h: number } | undefined => SIZES.get(building);
/** Every building known here. */
export const FOOTPRINTS: ReadonlyMap<string, { w: number; h: number }> = SIZES;
