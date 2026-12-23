/* Inhalte für „Kraftwerke von innen“: Bauteile, Erklärungen, Kennzahlen, Quellen.
   Jede Anlage: { id, name, modell, kurz, kpi:[[Wert, Einheit, Bezeichnung]], teile:{ id: {t, k, p:[Absätze], z:[[Bezeichnung, Wert]], q:[Quellen-ids]} } }
   Werte mit „ca.“ sind gerundet oder aus Zeichnungen abgeleitet, „berechnet“ heißt: aus den Herstellerangaben selbst gerechnet. */
export const QUELLEN = {
  tb: ['Nordex, Technische Beschreibung N163/5.X (2019)', 'https://www.uvp-verbund.de/documents-ige-ng/igc_st/9412BB32-65BE-451E-92C8-C6D6476DDE02/2.2_Technische_Beschreibung_N163.pdf'],
  dim: ['Nordex, Abmessungen Gondel und Blätter Delta4000', 'https://www.uvp-verbund.de/documents-ige-ng/igc_nw/c07acf07-955e-40c1-bed7-6c611ecbcd8b/05.2_Abmessungen-Gondel-und-Bl%C3%A4tter_D4k.pdf'],
  tr: ['Nordex, Transport und Zuwegung N163', 'https://uvp.niedersachsen.de/documents-ige-ng/igc_ni/B7FA3AC2-D5CA-4F08-9604-61517A914E08/05_1_Transport_Zuwegung_N163-6.x.pdf'],
  fd: ['Nordex, Fundament N163/5.X auf Hybridturm TCS164', 'https://www.uvp-verbund.de/documents-ige-ng/igc_mv/FCDB0945-7717-45D7-90E9-CA731F5CADEB/3.7.3%20Fundament_D4k_5.X_TCS164.pdf'],
  avv: ['Nordex, Tages- und Nachtkennzeichnung nach AVV', 'https://www.uvp-verbund.de/documents-ige-ng/igc_st/9412BB32-65BE-451E-92C8-C6D6476DDE02/2.8.1_AVV_Nordex_N163.PDF'],
  bnk: ['BWE, Faktencheck Bedarfsgesteuerte Nachtkennzeichnung (2026)', 'https://www.wind-energie.de/fileadmin/redaktion/dokumente/publikationen-oeffentlich/themen/02-technik-und-netze/06-betrieb/20260213_Faktencheck_BNK.pdf'],
  ksf: ['Nordex, Transport, Zuwegung und Krananforderungen N163', 'https://www.uvp-verbund.de/documents-ige-ng/igc_st/9412BB32-65BE-451E-92C8-C6D6476DDE02/2.3_Anforderung_KSF_Transport_N163.pdf'],
  hyb: ['Beschreibung eines Hybridturms (Bauart mit externer Vorspannung)', 'https://www.uvp-verbund.de/documents-ige-ng/igc_st/425629f8-135e-43e3-9108-6eeacf30a406/2.3.g_Beschreibung_Hybridturm_sw.pdf'],
  wl: ['Windletter, Nordex N175/6.X Delta4000: Triebstrang', 'https://windletteren.substack.com/p/nordex-n175-6x-wind-turbine'],
  nsk: ['NSK, Pendelrollenlager für Hauptwellen von Windenergieanlagen', 'https://www.nsk.com/am-en/tools-resources/knowledge-center/Technical-Journal/2026/highly-reliable-spherical-roller-bearings-for-wind-turbine-main-shafts/'],
  pa: ['Porté-Agel u. a., Wind-Turbine and Wind-Farm Flows: A Review (2020)', 'https://link.springer.com/article/10.1007/s10546-019-00473-0'],
  dlrn: ['DLR, Naher Nachlauf von Windturbinen (2025)', 'https://www.dlr.de/de/aktuelles/nachrichten/2025/dlr-erforscht-den-nahen-nachlauf-von-windturbinen'],
  wdb: ['Wissenschaftliche Dienste des Bundestags, Nachlaufströmung von Windenergieanlagen (2022)', 'https://bundestag.de/resource/blob/919868/18b8e759ff8a4b782befd451138d4003/WD-8-007-22-pdf-data.pdf'],
  swd: ['Stadtwerke Düsseldorf, Datenblatt Block Fortuna (2017)', 'https://www.swd-ag.de/medien/dokumente/ueber-uns/erzeugung-standorte/datenblatt-fortuna-2017.pdf'],
  swk: ['Stadtwerke Düsseldorf, Gaskraftwerk Lausward: technische Daten', 'https://www.swd-ag.de/ueber-uns/erzeugung-standorte/heizkraftwerke/gaskraftwerk-lausward/'],
  mid: ['Siemens Energy, Patent US 9,291,063 (Luftweg in der Gasturbine)', 'https://patents.google.com/patent/US9291063'],
  kla: ['Valve World, Kühlluftklappen an Siemens-Gasturbinen', 'https://www.valveworldexpo.com/en/Media_News/News/Business_News_Archive/Blow-off_and_cooling_air_dampers_for_major_project'],
  sib: ['Siemens, Referenz Heizkraftwerk Lausward (Gasverdichter)', 'https://assets.new.siemens.com/siemens/assets/api/uuid:be0df4d7-a135-460b-8931-62ad00f7e9ad/ref-bt-de-kraftwerk-lausward-referenzflyer-af.pdf'],
  due: ['unitracc, Fernwärme-Düker unter dem Rhein nach Heerdt (2012)', 'https://www.unitracc.de/aktuelles/news/punktlandung-unter-enormem-zeitdruck'],
  sie: ['Siemens, Broschüre Kraftwerk Lausward', 'https://assets.new.siemens.com/siemens/assets/api/uuid:ea476657-06f0-49a5-a6ff-10669c6b3dc4/lausward-broschuere.pdf'],
  kwa: ['kadawittfeldarchitektur, Kraftwerk Lausward (Lageplan, Schnitt, Fotos Jens Kirchner)', 'https://www.archdaily.com/789269/lausward-power-plant-kadawittfeldarchitektur'],
  ing: ['ingenieur.de, Schöne Fortuna (2016)', 'https://www.ingenieur.de/technik/fachbereiche/architektur/lausward-ein-kraftwerk-richtig-gut-aussehen/'],
  pm: ['POWER Magazine, Plant of the Year 2016: Lausward Fortuna', 'https://www.powermag.com/long-form-stories/2016-POWER-Plant-of-the-Year-Award/'],
  sgt: ['Siemens, SGT5-8000H Gas Turbine Series', 'https://assets.new.siemens.com/siemens/assets/api/uuid:13a463f34cfb80b549bf3f46da7a552e5e11c349/sgt-8000h-gas-turbine-series-en.pdf'],
  sgtp: ['Siemens, Gasturbine SGT5-8000H: Performance', 'https://assets.new.siemens.com/siemens/assets/api/uuid:18bd604a994da32ac694a4fdb0810f83672b0baa/gasturbine-sgt5-8000h-h-klasse-performance.pdf'],
  bnw: ['BauNetz Wissen, Block Fortuna im Kraftwerk Lausward', 'https://www.baunetzwissen.de/gebaeudetechnik/objekte/gewerbe-industrie/block-fortuna-im-kraftwerk-lausward-in-duesseldorf-4803736'],
  h2: ['Herstellerseite OGT5-8000H (vormals SGT5-8000H)', 'https://www.omterra.com/global/en/home/products/gas-turbines/ogt5-8000h.html'],
};

export const WIND = {
  id: 'wind',
  name: 'Windenergieanlage an Land',
  modell: 'Nordex N163/5.X · Hybridturm 164 m',
  kurz: 'Ein typisches Neuprojekt in Deutschland: drei Blätter, Getriebe, doppelt gespeister Asynchrongenerator und Transformator oben in der Gondel. Die Farbe der Streifen zeigt, wie schnell der Wind gerade ist: rot schnell, blau langsam. Wind und Leistung starten mit der aktuellen Lage in Aachen, berechnet aus Wetterdaten. Klick auf ein Bauteil oder einen Punkt.',
  kpi: [['5,7', 'MW', 'Nennleistung'], ['163', 'm', 'Rotordurchmesser'], ['164', 'm', 'Nabenhöhe'], ['245,5', 'm', 'Gesamthöhe']],
  fakten: [
    ['Überstrichene Fläche', '20.867 m² (fast drei Fußballfelder)'],
    ['Flächenleistung', '273 W/m²'],
    ['Einschalt- / Nenn- / Abschaltwind', '3 / ca. 12,5 / 26 m/s'],
    ['Rotordrehzahl', '6,0 bis 11,8 U/min, nominal ca. 10,4'],
    ['Auslegungslebensdauer', '20 Jahre'],
  ],
  teile: {
    blatt: {
      t: 'Rotorblätter', k: 'Wandeln die Bewegungsenergie des Windes in ein Drehmoment um.',
      p: [
        'Jedes Blatt arbeitet wie ein Flugzeugflügel. Am Profil entsteht Auftrieb, der das Blatt in Drehrichtung zieht. Angeströmt wird es nicht nur vom Wind, sondern auch vom Fahrtwind der eigenen Drehung. Außen ist der viel größer, deshalb ist das Blatt verwunden: an der Wurzel steil angestellt, an der Spitze fast flach.',
        'Die Blätter sind um knapp 4 m vorgebogen und um 4° nach vorn geneigt (Konus). Unter Last biegen sie sich zum Turm hin, und so bleibt genug Abstand. Im Modell ist die Durchbiegung geschätzt.',
        'Die rot-grau-roten Felder an den Spitzen (je 6 m) sind die vorgeschriebene Tageskennzeichnung für Flugzeuge.',
      ],
      z: [['Länge', '79,7 m'], ['Material', 'Glas- und kohlefaserverstärkter Kunststoff'], ['Masse', 'bis 26,9 t je Blatt'], ['Größte Blatttiefe', 'ca. 4,15 m (bei 10,3 m Radius)'], ['Blatttiefe bei 90 % Radius', '1,11 m'], ['Vorbiegung', 'ca. 3,95 m'], ['Spitzengeschwindigkeit', 'ca. 320 km/h bei 10,4 U/min (berechnet)'], ['Option', 'Hinterkantenkämme 0,3 bis 0,5 m gegen Schall']],
      q: ['tb', 'dim', 'tr', 'avv'],
    },
    nachlauf: {
      t: 'Wind und Nachlauf', k: 'Hinter dem Rotor ist die Luft langsamer und verwirbelt.',
      p: [
        'Die Farbe zeigt die Windgeschwindigkeit an jeder Stelle. Der Rotor nimmt dem Wind Energie ab, deshalb wird die Luft schon kurz davor und vor allem dahinter langsamer. Der Luftschlauch wird dabei breiter und dreht sich gegen die Laufrichtung des Rotors. Ganz abbremsen kann man den Wind nicht, sonst käme keine Luft nach. Mehr als 59 % der Energie sind darum nicht zu holen (Betz-Grenze).',
        'Jede Blattspitze zieht einen Wirbel hinter sich her, weil dort Luft von der Druckseite zur Saugseite strömt. Die drei Wirbel bilden eine Schraube um den Nachlauf. Weiter hinten stören sie sich gegenseitig und zerfallen in ungeordnete Turbulenz.',
        'Diese Turbulenz mischt schnelle Luft von außen in den Nachlauf. So erholt sich der Wind langsam wieder, aus Blau wird Grün und Gelb. Steht dort schon die nächste Anlage, erntet sie weniger Strom, und die Böen belasten ihre Blätter. Deshalb halten Windparks Abstand.',
        'Mit dem Knopf „Innenleben“ schneidest du die Strömung der Länge nach auf. Die Fläche geht senkrecht durch die Turmachse und zeigt überall die Geschwindigkeit. Die Pfeile sind Windprofile: je länger, desto schneller weht es im Mittel in dieser Höhe. Am Rand des Nachlaufs sind die Wirbel der Blattspitzen als einzelne Kerne zu sehen.',
        'Oben ist der Wind schneller als am Boden, weil Bewuchs und Gebäude ihn bremsen. Bei starkem Wind drehen die Blätter aus dem Wind und lassen mehr Luft durch. Dann ist der Nachlauf kaum noch zu sehen.',
      ],
      z: [['Naher Nachlauf', '2 bis 4 Rotordurchmesser, hier ca. 330 bis 650 m'], ['Üblicher Abstand im Windpark', '3 bis 10 Rotordurchmesser'], ['Farbskala', '48 bis 110 % des Windes auf Nabenhöhe'], ['Berechnung', 'Strahltheorie, Jensen-Modell und Höhenprofil, vereinfacht'], ['Wirbel', 'Größe und Zerfall anschaulich, nicht gemessen']],
      q: ['pa', 'dlrn', 'wdb'],
    },
    blattbau: {
      t: 'Blatt im Schnitt', k: 'Innen ist das Blatt hohl. Zwei Gurte und zwei Stege tragen fast die ganze Last.',
      p: [
        'Zum Hineinsehen liegt hier ein zweites Blatt auf der Lagerfläche. Es ist 22 m hinter der Wurzel durchgesägt und davor von oben geöffnet. Während des Betriebs läge dort keines.',
        'Der Wind will das Blatt wie einen Balken biegen. Dagegen wirken zwei Gurte (schwarz), einer in jeder Schale. Zwei Stege (hell) halten sie auf Abstand, zusammen bilden sie einen Kastenträger. Kohlefaser ist dafür beliebt, weil sie bei gleichem Gewicht viel steifer ist als Glasfaser.',
        'Die Schalen davor und dahinter geben nur die Form. Sie bestehen aus Glasfaser mit einem leichten Kern, zum Beispiel Balsaholz oder Schaum, damit sie nicht beulen. Ein Kupferseil leitet Blitze von den Fangpunkten in der Schale (Rezeptoren) zur Nabe und weiter in den Boden.',
      ],
      z: [['Länge / Masse', '79,7 m / bis 26,9 t'], ['Material', 'Glas- und kohlefaserverstärkter Kunststoff'], ['Lagerfläche beim Bau', '15 × 83 m'], ['Durchmesser an der Wurzel', 'ca. 3 m (Annahme)'], ['Innerer Aufbau', 'übliche Bauart, vereinfacht dargestellt']],
      q: ['tb', 'tr', 'ksf'],
    },
    nabe: {
      t: 'Nabe und Pitchsystem', k: 'Trägt die Blätter und dreht jedes einzeln in den passenden Winkel.',
      p: [
        'Die Nabe ist ein Gussteil. Jedes Blatt sitzt auf einem eigenen Drehlager und hat einen Elektromotor mit Planetengetriebe, der es um seine Längsachse dreht. Das heißt Pitch.',
        'Unterhalb des Nennwinds stehen die Blätter im Winkel mit dem besten Wirkungsgrad. Darüber drehen sie aus dem Wind und begrenzen die Leistung auf 5,7 MW. Zum Anhalten fahren sie auf 90° in die Fahnenstellung. Das ist die eigentliche Bremse der Anlage. Weil jedes Blatt einen eigenen Antrieb hat, ist sie dreifach vorhanden. Fällt der Strom aus, liefern Batterien in der Nabe die Energie. Stell den Wind auf über 12 m/s, dann siehst du, wie sich die Blätter drehen.',
        'Die Rotorachse ist um 5° nach oben geneigt, damit die Blätter auch beim Durchbiegen am Turm vorbeikommen.',
      ],
      z: [['Pitchlager', 'zweireihiges Vierpunktlager je Blatt, Verzahnung außen angenommen'], ['Pitchantrieb', 'Elektromotor, Federdruckbremse, Planetengetriebe'], ['Notversorgung', 'Batterien'], ['Nabe ohne Spinner', 'max. 57 t, 5,25 × 4,64 × 4,0 m'], ['Spinner', 'ca. 5,7 m breit'], ['Achsneigung / Konus', '5° / 4°']],
      q: ['tb', 'tr'],
    },
    welle: {
      t: 'Rotorwelle und Hauptlager', k: 'Überträgt das Drehmoment des Rotors ins Getriebe und trägt dessen Gewicht.',
      p: [
        'Die Hauptwelle ist eine geschmiedete Hohlwelle aus Vergütungsstahl. Direkt hinter der Nabe trägt sie das Hauptlager. Es nimmt das Gewicht des Rotors (rund 140 t) und den Schub des Windes auf.',
        'Das Hauptlager ist ein Pendelrollenlager. Der Innenring dreht mit der Welle, der Außenring sitzt fest im Gehäuse. Dazwischen laufen zwei Reihen tonnenförmiger Rollen, ein Käfig hält sie auf Abstand. Die Laufbahn im Außenring ist ein Stück einer Kugel. Deshalb darf sich die Welle unter Last etwas neigen, ohne dass die Rollen verkanten. Weil sie schräg stehen, fangen sie auch den Windschub längs der Welle ab.',
        'Mit rund 10 Umdrehungen pro Minute dreht das Lager so langsam, dass sich nur schwer ein tragender Schmierfilm bildet. Verschleiß an den Laufbahnen ist deshalb das Hauptproblem solcher Lager. Eine Pumpe drückt darum regelmäßig frisches Fett hinein.',
        'Das langsam drehende Drehmoment ist riesig: Bei Nennleistung und 10,4 U/min sind es rund 5,2 Millionen Newtonmeter, etwa 10.000-mal so viel wie bei einem kräftigen Automotor. Für Arbeiten in der Nabe lässt sich der Rotor über eine Arretierung im Lagergehäuse festsetzen.',
      ],
      z: [['Werkstoff der Welle', '42CrMo4 oder 34CrNiMo6, geschmiedet, hohl'], ['Hauptlager', 'Pendelrollenlager, fettgeschmiert'], ['Lager im Modell', 'ca. 2 m Außendurchmesser, 2 × 26 Rollen (Annahme)'], ['Drehmoment bei Nennlast', 'ca. 5,2 MNm (berechnet: P/ω)'], ['Masse Triebstrang', 'max. 84,1 t']],
      q: ['tb', 'tr', 'nsk'],
    },
    getriebe: {
      t: 'Getriebe', k: 'Macht aus 10 Umdrehungen pro Minute 1.215.',
      p: [
        'Ein kleiner, leichter Generator braucht hohe Drehzahlen, der Rotor dreht aber langsam. Das Getriebe übersetzt deshalb um den Faktor 121,5: zwei Planetenstufen, in denen sich Planetenräder um ein Sonnenrad drehen, und am Ende eine Stirnradstufe. Das Drehmoment sinkt dabei im selben Verhältnis.',
        'So läuft es: Die Rotorwelle dreht den blauen Träger mit den Planetenrädern. Die rollen im feststehenden Hohlrad ab und treiben das Sonnenrad in der Mitte schneller an. Das ist zugleich der Antrieb der zweiten Stufe. Das große Stirnrad am Ende treibt dann das kleine Ritzel auf der schnellen Welle. Aus der Nähe läuft das Modell in zehnfacher Zeitlupe, sonst würde man die Zähne nicht erkennen.',
        'Das Getriebe gehört zu den schwersten und wartungsintensivsten Teilen im Triebstrang. Bis zu 650 Liter Öl schmieren und kühlen es, und drei Filterstufen bis unter 5 µm halten Abrieb fern. Manche Hersteller, etwa Enercon, verzichten ganz darauf und bauen einen großen, langsam drehenden Ringgenerator ein.',
      ],
      z: [['Bauart', 'zwei Planetenstufen plus Stirnradstufe'], ['Übersetzung', '1 : 121,5 (50-Hz-Netz)'], ['Stufen im Modell', '5,4 × 6 × 3,75 (Zähnezahlen angenommen)'], ['Öl', 'VG 320, max. 650 l mit Kühlkreis'], ['Filter', '50 µm, 10 µm, unter 5 µm'], ['Öltemperatur', 'max. ca. 77 °C']],
      q: ['tb', 'wl'],
    },
    bremse: {
      t: 'Bremse und Kupplung', k: 'Hält den Rotor fest, wenn er schon fast steht.',
      p: [
        'Auf der schnellen Welle zwischen Getriebe und Generator sitzt eine Scheibenbremse mit einem Bremssattel. Weil das Drehmoment hier 121,5-mal kleiner ist als an der Rotorwelle, reicht eine kleine Scheibe.',
        'Gebremst wird vor allem aerodynamisch, indem die Blätter aus dem Wind drehen. Die mechanische Bremse hält den Rotor danach fest. Eine Kupplung gleicht kleine Versätze zwischen Getriebe und Generator aus.',
      ],
      z: [['Bauart', 'aktive Scheibenbremse, 1 Sattel, organische Beläge'], ['Drehmoment an der schnellen Welle', 'ca. 43 kNm bei Nennlast (berechnet)'], ['Hauptbremse', 'Blattverstellung (Fahnenstellung)']],
      q: ['tb'],
    },
    generator: {
      t: 'Generator', k: 'Wandelt die Drehung in Drehstrom mit 750 V.',
      p: [
        'Es ist ein doppelt gespeister Asynchrongenerator mit sechs Polen. Der Ständer hängt ohne Umrichter am Transformator und damit am Netz. Der Läufer ist über Schleifringe mit dem Umrichter verbunden, der ihm Drehstrom mit einstellbarer Frequenz einprägt. So liefert der Ständer immer 50 Hz, obwohl er zwischen 650 und 1.500 U/min dreht, also bis zu 35 % langsamer oder 50 % schneller als die synchronen 1.000 U/min.',
        'Der Vorteil: Nur der Schlupfanteil der Leistung läuft über den Umrichter, höchstens etwa ein Drittel. Der kann deshalb kleiner und billiger sein als bei einem Vollumrichter.',
        'Im Schnitt siehst du außen den Ständer mit Blechpaket und Kupferwicklung, innen den Läufer und ganz hinten die drei Schleifringe mit den Bürsten.',
        'Es ist Drehstrom: drei Wechselströme, die zeitlich um ein Drittel versetzt schwingen. Deshalb gibt es immer drei Leiter, im Modell rot, gelb und blau. Bei 750 V ist der Strom so groß, dass sich je Phase mehrere Kabel die Arbeit teilen (Anzahl angenommen). Die Streifen zeigen, wohin die Energie fließt. Der Strom selbst schwingt 50-mal pro Sekunde hin und her.',
      ],
      z: [['Typ', 'doppelt gespeiste Asynchronmaschine, 6-polig, Schleifringe'], ['Spannung', '750 V'], ['Drehzahl', '650 bis 1.500 U/min'], ['Masse', 'ca. 10,6 t'], ['Schutzart', 'IP54'], ['Kühlung', 'Wasser/Luft']],
      q: ['tb'],
    },
    umrichter: {
      t: 'Umrichter', k: 'Leistungselektronik, die Drehzahl und Netzverhalten regelt.',
      p: [
        'Der Umrichter speist den Läufer des Generators und steuert damit Drehzahl, Wirkleistung und Blindleistung. So kann die Anlage dem Netz Spannung stützen: Der Leistungsfaktor lässt sich zwischen 0,90 untererregt und 0,90 übererregt einstellen.',
        'Achte auf die Streifen an den Läuferkabeln: Unter 1.000 U/min fließt Leistung aus dem Netz in den Läufer hinein, darüber liefert auch der Läufer Leistung ins Netz. Deshalb tragen die Schilder dort einen Doppelpfeil. Im Modell kippt die Richtung bei gut 8 m/s Wind.',
        'Bei Netzfehlern muss die Anlage am Netz bleiben und Blindstrom liefern, statt abzuschalten. Das verlangen die Netzanschlussregeln.',
      ],
      z: [['Anordnung', 'rotorseitig, zum Mittelspannungstrafo verbunden'], ['Kühlung', 'Wasser'], ['Leistungsfaktor', '0,90 untererregt bis 0,90 übererregt'], ['Nennstrom der Anlage bei voller Blindleistung', '4.876 A bei 750 V']],
      q: ['tb'],
    },
    trafo: {
      t: 'Transformator', k: 'Hebt 750 V auf 20 bis 34 kV, schon oben in der Gondel.',
      p: [
        'Bei 750 V fließen fast 5.000 A. Dafür bräuchte man dicke Kupferkabel durch den ganzen Turm. Deshalb sitzt der Trafo in der Gondel und schickt die Leistung mit 20, 30 oder 34 kV hinunter. Bei 30 kV fließt nur noch ein Vierzigstel des Stroms.',
        'Statt Mineralöl ist er mit Ester gefüllt. Das ist biologisch abbaubar und brennt schwerer. Im Kessel steckt ein Eisenkern mit drei Schenkeln, einer je Phase. Auf jedem sitzen zwei Wicklungen: innen die für 750 V, außen die für die Mittelspannung (Anordnung üblich, hier vereinfacht). Die Wärme gibt er über einen Ester/Wasser-Tauscher an den Kühler auf dem Dach ab.',
      ],
      z: [['Bemessungsleistung', '6.350 kVA'], ['Spannung', '750 V auf 20, 30 oder 34 kV'], ['Schaltgruppe', 'Dy5'], ['Höchster Wirkungsgrad', 'mind. 99,571 % (bei Teillast)'], ['Verluste', '3 kW Leerlauf, 70 kW Kurzschluss'], ['Masse', 'ca. 9 t']],
      q: ['tb'],
    },
    kuehlung: {
      t: 'Kühlung', k: 'Führt die Abwärme von Getriebe, Generator, Umrichter und Trafo ab.',
      p: [
        'Auch bei hohem Wirkungsgrad gehen einige Prozent der Leistung als Wärme verloren, bei Volllast also Hunderte Kilowatt. Glykol-Wasser-Kreisläufe sammeln sie ein und geben sie über einen passiven Kühler auf dem Dach an den Wind ab, ohne eigene Lüfter. Die roten Leitungen sind warm, die blauen kommen gekühlt zurück. Gezeigt sind die Leitungen zu Getriebe und Generator, zusammengefasst zu einem Kreislauf. In echt sind es zwei: einer für das Getriebe, einer für Generator, Umrichter und Trafo.',
        'Im Winter heizt das System: Getriebeöl, Generator und Schaltschränke werden vor dem Start gewärmt. Betrieb ist zwischen −20 °C und +40 °C möglich.',
      ],
      z: [['Kühlmittel', 'Glykol-Wasser'], ['Rückkühler', 'passiv, Wasser/Luft, auf dem Dach'], ['Getriebe', 'Öl/Wasser-Tauscher mit Bypass'], ['Betriebstemperatur', '−20 bis +40 °C'], ['Eigenbedarf der Anlage', 'ca. 15 kW im Mittel']],
      q: ['tb'],
    },
    messung: {
      t: 'Windmessung', k: 'Zwei unabhängige Messsysteme auf dem Dach.',
      p: [
        'Die Anlage misst Windgeschwindigkeit und -richtung selbst. Ein System regelt, das zweite überwacht das erste. Daraus entscheidet die Steuerung, wann sie anläuft (ab 3 m/s), wohin sie die Gondel dreht und wann sie bei Sturm abschaltet (ab 26 m/s, wieder an bei 25,5 m/s).',
        'Weil der Rotor davor die Strömung verwirbelt, ist die Messung auf der Gondel ungenau. Die Leistung wird deshalb vor allem über Drehzahl und Pitch geregelt. Die Messung ist zum Ausrichten und Schützen da.',
      ],
      z: [['Systeme', '2, unabhängig'], ['Einschaltwind', '3 m/s'], ['Abschaltwind', '26 m/s'], ['Wiedereinschalten', '25,5 m/s'], ['Bauart der Sensoren im Modell', 'Schalenstern mit Windfahne und Ultraschall (Annahme)']],
      q: ['tb'],
    },
    befeuerung: {
      t: 'Kennzeichnung und Befeuerung', k: 'Macht die Anlage für Flugzeuge sichtbar, bei Tag und bei Nacht.',
      p: [
        'Für so hohe Anlagen schreibt die AVV Kennzeichnung am Tag vor: rot-grau-rote Blattspitzen. Über 150 m Gesamthöhe kommen ein 3 m breiter roter Ring am Turm bei etwa 40 m und ein mindestens 2 m hoher roter Streifen um die Gondel dazu.',
        'Nachts blinkt auf dem Dach das „Feuer W, rot“ (2 × 170 cd), und am Turm leuchten auf etwa 102 m sechs rote Dauerlichter. Seit 1. Januar 2025 ist die bedarfsgesteuerte Nachtkennzeichnung Pflicht: Die Lichter gehen nur an, wenn ein Flugzeug in 4 km Umkreis und bis 600 m darüber ist. Das spart bis zu 95 % der Blinkzeit. In der Nachtansicht fliegt deshalb alle halbe Minute ein Flugzeug vorbei und schaltet die Lichter ein, viel schneller als in echt.',
      ],
      z: [['Blattspitzen', '3 Felder à 6 m, rot-grau-rot'], ['Turm', 'roter Ring, 3 m, in 40 ± 5 m'], ['Gondel', 'roter Streifen, mind. 2 m'], ['Nachts Dach', '2 × 170 cd „Feuer W, rot“, 16 h USV'], ['Nachts Turm', '6 × 10 cd rot auf ca. 102 m'], ['BNK', 'Pflicht seit 1.1.2025 (§ 9 Abs. 8 EEG)']],
      q: ['avv', 'bnk'],
    },
    azimut: {
      t: 'Azimutsystem', k: 'Dreht die ganze Gondel in den Wind.',
      p: [
        'Zwischen Turm und Gondel sitzt ein großes Drehlager mit Zähnen an der Außenseite. Der Zahnkranz steht fest auf dem Turm. Sechs Elektromotoren mit Planetengetrieben greifen von außen hinein und drehen die Gondel mit etwa 0,4° pro Sekunde. Eine halbe Umdrehung dauert also gut sieben Minuten. Hier schwenkt die Gondel zur Ansicht deutlich schneller hin und her.',
        'Weil die Kabel durch den Turm laufen, darf sich die Gondel nicht beliebig oft in eine Richtung drehen. Ein Umlenkbogen führt sie genau in die Drehachse. Darunter hängen sie frei im Turm, von Scheiben auf Abstand gehalten, und bilden eine Schlaufe. So können sie sich verdrehen. Nach einigen Umdrehungen dreht die Steuerung bei wenig Wind zurück und entdrillt die Kabel.',
      ],
      z: [['Antriebe', '6, je Motor mit Federdruckbremse und 4-stufigem Planetengetriebe'], ['Lager', 'zweireihiges Vierpunktlager, außen verzahnt'], ['Lage der Antriebe', 'Annahme'], ['Geschwindigkeit', 'ca. 0,4 °/s']],
      q: ['tb'],
    },
    gondel: {
      t: 'Gondel', k: 'Das Maschinenhaus trägt den Triebstrang und schützt ihn vor Wetter.',
      p: [
        'Ein gegossener Maschinenträger nimmt alle Kräfte des Rotors auf und leitet sie über das Azimutlager in den Turm. Die Verkleidung schützt die Technik vor Regen, Salz und Kälte.',
        'Ein fest eingebauter Kettenzug mit Laufkatze hebt Ersatzteile. Für große Reparaturen, etwa am Getriebe, kommt trotzdem ein Kran. Die Gondel wird ohne Triebstrang und Nabe angeliefert und oben zusammengesetzt.',
      ],
      z: [['Maße', 'ca. 12,8 × 4,3 × 4,0 m (ohne Anbauten)'], ['Masse ohne Triebstrang', 'max. 73,6 t'], ['Masse Triebstrang', 'max. 84,1 t'], ['Gesamtlänge mit Nabe', 'ca. 17,3 m'], ['Blitzschutz', 'Klasse I']],
      q: ['tr', 'dim', 'tb'],
    },
    turm: {
      t: 'Hybridturm', k: 'Unten Beton, oben Stahl, 164 m bis zur Nabe.',
      p: [
        'Der untere Teil besteht aus Betonfertigteilen, die in Ringen aufeinandergestapelt und mit Stahllitzen verspannt werden. Darauf sitzen zwei Stahlrohrsektionen. Beton erlaubt unten große Durchmesser, die als Stahlrohr nicht mehr über Straßen passen würden.',
        'Höhe lohnt sich: Der Wind nimmt mit der Höhe zu. Nach einer gängigen Faustformel weht er auf 164 m rund 10 % stärker als auf 100 m. Weil die Leistung mit der dritten Potenz wächst, sind das gut 30 % mehr Energie im Wind.',
        'Die Durchmesser im Modell sind geschätzt, der Hersteller nennt sie nicht.',
      ],
      z: [['Typ', 'TCS164, Beton-Stahl-Hybrid'], ['Nabenhöhe', '164 m'], ['Stahlsektionen', '2'], ['Max. Segmentlänge / -masse', '30 m / 80 t'], ['Höhengewinn 100 auf 164 m', 'ca. +10 % Wind, +34 % Leistung im Wind (berechnet, Exponent 0,2)']],
      q: ['tb', 'tr'],
    },
    turminnen: {
      t: 'Turm von innen', k: 'Aufzug, Leiter, Stromkabel und die Stahlseile, die den Betonturm zusammendrücken.',
      p: [
        'Beton hält Druck gut aus, Zug kaum. Damit bei Sturm keine Fuge aufgeht, spannen Stahlseile den Betonteil dauerhaft zusammen. Sie laufen innen frei vom Übergangsstück auf rund 100 m bis ins Fundament. So lassen sie sich prüfen und nachspannen. Bei dieser Bauart sind es zum Beispiel 24 Stück.',
        'Nach oben geht es mit einer Befahranlage, einem kleinen Aufzug, oder über die Leiter mit Fallschutz. Dazwischen liegen Plattformen zum Ausruhen und Arbeiten.',
        'Drei Kabel bringen die Leistung als Drehstrom mit Mittelspannung nach unten, eines je Phase. Oben bilden sie eine Schlaufe, damit sich die Gondel drehen kann. Darunter sind sie an einer Kabelleiter festgeschellt, bis sie im Turmfuß gemeinsam in ein Feld der Schaltanlage laufen.',
      ],
      z: [['Aufstieg', 'Befahranlage und Steigleiter mit Fallschutz'], ['Vorspannung', '24 externe Spannglieder (vergleichbarer Turm)'], ['Übergang Beton zu Stahl', 'Stahladapter, Höhe ca. 102 m geschätzt'], ['Wandstärke Beton', 'ca. 30 cm (Annahme)'], ['Lage von Aufzug, Leiter, Plattformen', 'angenommen']],
      q: ['tb', 'hyb'],
    },
    fundament: {
      t: 'Fundament', k: 'Ein runder Betonteller mit 24 m Durchmesser hält die Anlage aufrecht.',
      p: [
        'Das Flachfundament muss vor allem das Kippen verhindern, denn der Schub auf den Rotor greift in 164 m Höhe an. Dagegen wirken das Eigengewicht von rund 1.870 t Beton und die Erde, die darüber geschüttet wird.',
        'Es reicht knapp einen Meter tief und ragt in der Mitte als Sockel heraus, auf dem der Turm steht. Im Schnitt siehst du die Bewehrung: Stahlstäbe unten und oben, weil das Fundament unter der Kipplast wie eine dicke Platte gebogen wird. Der Korb ist vereinfacht, in echt liegen die Stäbe viel dichter. Bei weichem Boden kommen Pfähle darunter.',
      ],
      z: [['Durchmesser', '24,0 m'], ['Höhe', '2,80 m'], ['Sockel', '10,9 m Durchmesser'], ['Beton', 'ca. 748 m³ (C30/37, C40/50)'], ['Bewehrungsstahl', '101 t'], ['Einbindetiefe', '0,89 m']],
      q: ['fd'],
    },
    netz: {
      t: 'Netzanschluss', k: 'Im Turmfuß wird geschaltet, im Boden geht es zum Umspannwerk.',
      p: [
        'Im Turmfuß steht eine Mittelspannungsschaltanlage mit Vakuum-Leistungsschalter. Sie trennt die Anlage bei Fehlern vom Netz. Von dort läuft ein Erdkabel, hier über eine kleine Übergabestation, zum Umspannwerk des Windparks, wo der Strom meist auf 110 kV hochtransformiert wird.',
        'Die Anlage braucht auch selbst Strom für Steuerung, Heizung, Pitch und Azimut. Speist sie ein, sind das im Mittel rund 15 kW, die sie selbst erzeugt. Steht sie still, holt sie den Strom aus dem Netz: an einem Standort mit 6,5 m/s mittlerem Wind etwa 10 MWh im Jahr.',
      ],
      z: [['Schaltanlage', '24, 36 oder 40,5 kV, 630 A, SF₆-isoliert'], ['Leistungsschalter', 'Vakuum'], ['Eigenbedarf im Betrieb', 'ca. 15 kW'], ['Bezug aus dem Netz', 'ca. 10 MWh/Jahr']],
      q: ['tb'],
    },
    kranplatz: {
      t: 'Kranplatz und Zuwegung', k: 'Eine geschotterte Fläche für den Kran, die nach dem Bau liegen bleibt.',
      p: [
        'Zum Aufbau braucht es einen Großkran, der Turmteile, Gondel und Blätter auf 164 m hebt. Er steht auf einer ebenen, verdichteten Schotterfläche. Sie bleibt meist für Reparaturen erhalten, etwa wenn ein Blatt oder das Getriebe getauscht werden muss.',
        'Lagerflächen für die Blätter und den Platz zum Zusammenbau des Krans braucht man nur auf Zeit. Danach wird dort wieder geackert. Die Zufahrt muss mindestens 4,5 m breit sein.',
      ],
      z: [['Kranstellfläche', '45 × 35 m (Hybridturm 164 m)'], ['Tragfähigkeit', 'mind. 250 kN/m²'], ['Zuwegung', 'mind. 4,5 m breit'], ['Blattlagerfläche beim Bau', '15 × 83 m'], ['Montagefläche Kranausleger', '210 m lang'], ['Lage von Kranplatz und Weg', 'frei angeordnet']],
      q: ['ksf'],
    },
  },
};

/* Vereinfachte Betriebskurve der N163/5.X: Leistungsbeiwert bis ~0,47, weiche Begrenzung auf Nennleistung,
   Drehzahl 6 bis 10,4 U/min bei Schnelllaufzahl 8,5, Pitch über Nennwind. Modell, keine Herstellerkurve. */
export function betrieb(v, rho = 1.225) { // v = Wind auf Nabenhöhe in m/s, rho = Luftdichte in kg/m³
  const R = 81.5, A = 20867, Pr = 5.7, iG = 121.5;
  const pw = 0.5 * rho * A * v ** 3 / 1e6; // Leistung im Wind, MW
  const tsr = (n) => n * 2 * Math.PI / 60 * R;
  if (v < 3 || v >= 26) {
    const sturm = v >= 26, n = sturm ? 0 : Math.min(1.2, v * 0.35);
    return { v, P: 0, pw, cp: 0, n, ng: n * iG, pitch: sturm ? 90 : 70, tip: tsr(n) * 3.6, st: sturm ? 'Sturmabschaltung' : v < 1 ? 'Stillstand' : 'Trudeln, zu wenig Wind' };
  }
  const cpA = v < 5.5 ? 0.30 + 0.17 * (v - 3) / 2.5 : 0.47;
  const pa = pw * cpA, P = Math.pow(pa ** -5 + Pr ** -5, -1 / 5);
  const n = Math.max(6, Math.min(10.4, 8.5 * v / R * 60 / (2 * Math.PI)));
  const pitch = v > 11.3 ? 1.75 * (v - 11.3) : 0;
  return { v, P, pw, cp: P / pw, n, ng: n * iG, pitch, tip: tsr(n) * 3.6, st: P > Pr * 0.985 ? 'Volllast, Blätter regeln ab' : 'Teillast, Blätter im besten Winkel' };
}

WIND.order = ['blatt', 'nachlauf', 'blattbau', 'nabe', 'welle', 'getriebe', 'bremse', 'generator', 'umrichter', 'trafo', 'kuehlung', 'messung', 'befeuerung', 'azimut', 'gondel', 'turm', 'turminnen', 'fundament', 'netz', 'kranplatz'];
WIND.inner = ['nabe', 'welle', 'getriebe', 'bremse', 'generator', 'umrichter', 'trafo', 'kuehlung', 'azimut'];
WIND.src = ['tb', 'dim'];

/* ===================== Gaskraftwerk: GuD-Block in Einwellenanordnung (Vorbild Düsseldorf-Lausward, Block Fortuna) ===================== */
export const GAS = {
  id: 'gas',
  name: 'Gas-und-Dampf-Kraftwerk',
  modell: 'GuD-Block nach Vorbild Lausward „Fortuna“ · 595 MW',
  kurz: 'Ein moderner GuD-Block: Die Gasturbine erzeugt zwei Drittel des Stroms, ihre 625 °C heißen Abgase machen im Abhitzekessel Dampf für die Dampfturbine. Beide treiben über eine Welle denselben Generator an. Klick auf ein Bauteil oder einen Punkt.',
  kpi: [['595', 'MW', 'elektrisch netto'], ['61,5', '%', 'Wirkungsgrad'], ['300', 'MW', 'Fernwärme'], ['50', 'm', 'Wellenstrang']],
  fakten: [
    ['Gasturbine / Dampfturbine', 'ca. 385 / 220 MW brutto'],
    ['Rekord im Abnahmetest', '603,8 MW netto bei 61,5 %'],
    ['Erdgas bei Volllast', 'ca. 105.000 m³ pro Stunde'],
    ['Brennstoffnutzung mit Fernwärme', 'bis 85 %'],
    ['Laständerung', 'bis 35 MW pro Minute'],
    ['Mindestlast', 'ca. 325 MW (laut Siemens)'],
    ['In Betrieb seit', '2016'],
  ],
  order: ['halle', 'ansaug', 'verdichter', 'brennkammer', 'turbine', 'generator', 'dampfturbine', 'kondensator', 'kessel', 'kamin', 'speicher', 'trafo', 'eigen', 'gas', 'netz'],
  inner: ['verdichter', 'brennkammer', 'turbine', 'generator', 'dampfturbine', 'kondensator', 'eigen'],
  // Führung: in Reihenfolge des Energieflusses, gesprochen und als Untertitel
  tour: [
    { p: null, t: 'Überblick', s: 'Das Kraftwerk Lausward steht am Rheinhafen in Düsseldorf. Block Fortuna ist ein Gas-und-Dampf-Kraftwerk der Stadtwerke Düsseldorf und seit Anfang 2016 in Betrieb. Er liefert rund 600 Megawatt Strom und bis zu 300 Megawatt Fernwärme. Das Prinzip: Eine Gasturbine erzeugt Strom, und ihre heißen Abgase erzeugen Dampf für eine zweite Turbine.' },
    { p: 'gas', t: 'Gasversorgung', s: 'Das Erdgas kommt mit gut 40 bar aus der Fernleitung. In der Gasstation wird es gefiltert, gemessen und vorgewärmt. Bei Volllast verbraucht der Block rund 105.000 Kubikmeter pro Stunde. Das entspricht etwa dem Verbrauch eines Einfamilienhauses in fünfzig Jahren.' },
    { p: 'ansaug', t: 'Ansaughaus', s: 'Das Ansaughaus versorgt die Gasturbine mit Verbrennungsluft, bei Volllast rund 800 Kilogramm pro Sekunde. Die dreieckigen Hauben halten Regen ab. Dahinter entfernen Filter den Staub, weil Partikel die Schaufeln beschädigen würden.' },
    { p: 'verdichter', t: 'Verdichter', s: 'Der Verdichter presst die Luft in dreizehn Stufen auf etwa den zwanzigfachen Druck. Dabei erwärmt sie sich auf über 400 Grad.' },
    { p: 'brennkammer', t: 'Brennkammern', s: 'Sechzehn Brennkammern sind ringförmig um die Welle angeordnet. Darin verbrennt das Erdgas mit der verdichteten Luft bei rund 1.500 Grad. Das liegt über dem Schmelzpunkt der Turbinenschaufeln. Eine Keramikschicht und Kühlluft schützen das Metall.' },
    { p: 'turbine', t: 'Gasturbine', s: 'Das heiße Gas strömt durch vier Turbinenstufen und dreht die Welle mit 3.000 Umdrehungen pro Minute. Das entspricht der Netzfrequenz von 50 Hertz. Die Gasturbine vom Typ SGT5-8000H leistet etwa 385 Megawatt. Sie ist 13 Meter lang und wiegt 457 Tonnen. Das Abgas verlässt sie mit über 600 Grad.' },
    { p: 'kessel', t: 'Abhitzekessel', s: 'Der Abhitzekessel nutzt die Wärme des Abgases, um Dampf zu erzeugen. Das Abgas strömt an gut 18.000 Rohren vorbei, in denen Wasser verdampft und auf bis zu 600 Grad überhitzt wird. Aneinandergereiht sind die Rohre rund 400 Kilometer lang. Die Farben zeigen den Temperaturverlauf, von heiß in Rot bis kühl in Blau.' },
    { p: 'kamin', t: 'Schornstein im Glasturm', s: 'Nach dem Kessel hat das Abgas nur noch etwa 80 Grad. Es verlässt die Anlage über den Schornstein. Dieser steht in einem 58 Meter hohen Glasturm, der nachts grün beleuchtet ist.' },
    { p: 'dampfturbine', t: 'Dampfturbine', s: 'Der Dampf durchströmt nacheinander den Hochdruck-, den Mitteldruck- und den Niederdruckteil. Dabei sinkt sein Druck, und sein Volumen nimmt stark zu. Deshalb werden die Schaufeln zum Ende hin immer länger. Im Niederdruckteil strömt der Dampf von der Mitte aus nach beiden Seiten. Die Dampfturbine leistet rund 220 Megawatt.' },
    { p: 'kondensator', t: 'Kondensator', s: 'Der Kondensator liegt unter der Niederdruckturbine. Rheinwasser fließt durch die Kühlrohre, und der Dampf kondensiert an ihrer Außenseite. Dabei entsteht ein starker Unterdruck, der die Leistung der Turbine erhöht. Das Kondensat wird zurück in den Kessel gepumpt.' },
    { p: 'generator', t: 'Generator', s: 'Gasturbine, Dampfturbine und Generator sitzen auf einer gemeinsamen Welle. Sie ist rund 50 Meter lang. Der Generator wandelt die Drehbewegung in Drehstrom um, bis zu 630 Megawatt. Er wiegt 462 Tonnen und wird mit Wasserstoff gekühlt, weil dieses Gas Wärme besonders gut abführt.' },
    { p: 'trafo', t: 'Transformator', s: 'Der Transformator erhöht die Spannung des Generators von 21.000 auf 110.000 Volt. Bei höherer Spannung fließt für dieselbe Leistung weniger Strom. Dadurch sinken die Verluste in den Leitungen.' },
    { p: 'netz', t: 'Netzanschluss', s: 'Der Strom fließt als Drehstrom über drei Leiter in das 110-Kilovolt-Netz der Stadt. Der Block kann seine Leistung um bis zu 35 Megawatt pro Minute ändern. So gleicht er Schwankungen bei Wind- und Solarstrom aus.' },
    { p: 'speicher', t: 'Fernwärme und Wärmespeicher', s: 'Für die Fernwärme wird Dampf aus der Turbine entnommen. Er erhitzt in Wärmetauschern das Wasser des Fernwärmenetzes. Der 57 Meter hohe Speicher fasst 35.000 Kubikmeter heißes Wasser. Damit lassen sich Strom- und Wärmeerzeugung zeitlich voneinander trennen.' },
    { p: null, t: 'Wirkungsgrad', s: 'Bei reiner Stromerzeugung wandelt der Block gut 61 Prozent der Energie im Erdgas in Strom um. Wird zusätzlich Fernwärme ausgekoppelt, sind bis zu 85 Prozent nutzbar.' },
  ],
  teile: {
    halle: {
      t: 'Maschinenhalle', k: 'Hier stehen Gasturbine, Generator und Dampfturbine, 50 Meter Maschine in einer Reihe.',
      p: [
        'Die Gebäude stehen in einer Reihe: im Westen das Mehrzweckgebäude mit der Fernwärmestation, dann die gut 30 Meter hohe Maschinenhalle mit der ganzen Wellenlinie, dahinter das rund 42 Meter hohe Kesselhaus und am Ende der 58 Meter hohe Glasturm. Auf der Rückseite liegen ein schwarzer Sockelbau mit abgerundeter Ecke, auf ihm das weiße Ansaughaus, und davor die Gasstation.',
        'Gasturbine, Generator und Dampfturbine stehen hintereinander auf einem massiven Betontisch. Er ist vom Hallenboden entkoppelt, damit sich Schwingungen der Maschinen nicht ins Gebäude übertragen.',
        'Unter dem Dach läuft ein Brückenkran. Bei einer Revision hebt er Gehäusehälften und Läufer heraus, die einzelnen Teile wiegen bis zu einigen hundert Tonnen.',
        'Außen sind die Gebäude mit hellgrauen, silbern beschichteten Blechkassetten verkleidet. In festem Abstand von gut sechs Metern laufen schmale, dunkle Fugen vom Boden bis zum Dach. In ihnen sitzen LED-Leisten, nachts leuchten sie grün und zeichnen das Raster nach (Mond-Knopf am Modell). Drinnen fallen die blaue Schallhaube der Dampfturbine, gelbe Geländer und der gelbe Hallenkran auf. Mit dem Knopf für das Innenleben verschwindet im Modell die vordere Hälfte der Halle.',
      ],
      z: [['Wellenstrang', 'ca. 50 m'], ['Gesamtgewicht Turbinen und Generator', 'ca. 1.450 t'], ['Halle (Modell)', 'ca. 64 × 34 m, 33 m hoch']],
      q: ['kwa', 'ing', 'sie', 'pm'],
    },
    ansaug: {
      t: 'Ansaughaus', k: 'Hier atmet die Gasturbine: rund 800 kg Luft pro Sekunde.',
      p: [
        'Die Turbine saugt mehr als doppelt so viel Luft an, wie zum Verbrennen nötig wäre. Der Überschuss kühlt die Verbrennungsgase so weit, dass die Schaufeln sie aushalten. Das Ansaughaus mit seinen weißen Wetterschutzhauben sitzt in Düsseldorf auf dem schwarzen Sockelbau an der Rückseite der Halle.',
        'Von dort geht es durch die Hallenwand in einen breiten Kasten mit Schalldämpfern. Dahinter wird der Kanal schmaler, senkt sich ab und endet im Ansauggehäuse, das flach zwischen Generator und Gasturbine steht. Es umschließt die Welle, damit die Luft von allen Seiten in den Einlauftrichter strömt. Form und Lage folgen Fotos aus der Halle und einer Schnittzeichnung von Siemens, die Maße sind daraus geschätzt.',
        'Mehrere Filterstufen holen Staub, Pollen und Salz aus der Luft. Schon eine dünne Schmutzschicht auf den Verdichterschaufeln kostet messbar Leistung. Die senkrechten Platten im Schalldämpfer fangen das Fauchen des Verdichters ab.',
        'Kalte Luft ist dichter: An einem Wintertag schafft die Turbine einige Prozent mehr Leistung als im Hochsommer.',
      ],
      z: [['Luftmenge', 'ca. 800 kg/s (berechnet: Abgas 820 kg/s minus Gas)'], ['Aufbau', 'Wetterschutz, Vorfilter, Feinfilter, Schalldämpfer, Ansauggehäuse']],
      q: ['swk', 'sgt', 'pm'],
    },
    verdichter: {
      t: 'Verdichter', k: '13 Stufen pressen die Luft auf rund das 20-Fache zusammen.',
      p: [
        'Jede Stufe besteht aus einem Kranz drehender Laufschaufeln, der die Luft beschleunigt, und einem feststehenden Leitschaufelkranz, der sie wieder abbremst und umlenkt. Dabei steigen Druck und Temperatur. Am Ende ist die Luft rund 450 °C heiß, nur durch das Verdichten.',
        'Vier Reihen Leitschaufeln lassen sich verstellen. Damit drosselt die Turbine bei Teillast die Luftmenge und hält ihre Abgastemperatur hoch, damit der Kessel weiter guten Dampf machen kann.',
        'Der Verdichter frisst etwa die Hälfte der Arbeit, die die Turbine leistet. Netto bleibt deshalb nur der Rest für den Generator.',
      ],
      z: [['Stufen', '13, davon 4 mit verstellbaren Leitschaufeln'], ['Druckverhältnis', '19,2 : 1'], ['Drehzahl', '3.000 U/min (Netzfrequenz)']],
      q: ['swk', 'sgtp'],
    },
    brennkammer: {
      t: 'Brennkammern', k: '16 Brennkammern im Kreis, rund 1.500 °C heiß.',
      p: [
        'Die 16 Rohrbrennkammern sitzen schräg im Kreis um die Maschine: Der Brenner liegt außen und vorn, das Flammrohr zielt nach innen und hinten, ein Übergangsstück führt das heiße Gas genau vor die erste Leitschaufelreihe. Von außen sieht man nur die Brennerdeckel mit den Gasanschlüssen, die aus drei Verteilerringen gespeist werden.',
        'Die Luft nimmt einen Umweg. Hinter dem Verdichter bremst ein Diffusor sie ab, dann füllt sie den Raum um die Brennkammern. Sie strömt außen an den heißen Übergangsstücken und Flammrohren entlang nach vorn, also entgegen der Flamme, und kühlt dabei deren Wände. Erst am Brennerdeckel kehrt sie um, mischt sich mit dem Gas und tritt durch die Brenner ins Flammrohr ein.',
        'In jeder Brennkammer wird Erdgas mit Luft vorgemischt und mager verbrannt. Mager heißt: viel Luft, keine heißen Flammenspitzen. So entstehen wenig Stickoxide, unter 25 ppm, ganz ohne Katalysator.',
        'Am Eintritt in die Turbine ist das Gas rund 1.500 °C heiß. Das liegt über dem Schmelzpunkt der Schaufelwerkstoffe. Sie überleben nur, weil kühlere Luft aus dem Verdichter durch feine Kanäle in ihrem Inneren strömt und als Film über ihre Oberfläche gelegt wird, dazu kommt eine keramische Schutzschicht.',
        'Wasserstoff verbrennt schneller und heißer als Erdgas. Diese Brenner vertragen heute bis zu 30 Volumenprozent Wasserstoff. Für reinen Wasserstoff braucht es neue Brennkammern, die Hersteller arbeiten daran.',
      ],
      z: [['Anzahl', '16 Rohrbrennkammern, schräg im Kreis'], ['Luftführung', 'Gegenstrom, Umkehr am Brennerdeckel'], ['Gasstufen', 'Pilot und zwei Hauptstufen (Verteilerringe)'], ['Temperatur vor der ersten Schaufel', 'ca. 1.500 °C'], ['Stickoxide', '≤ 25 ppm bei 15 % O₂'], ['Wasserstoff', 'bis 30 Vol.-% beigemischt']],
      q: ['sgtp', 'mid', 'h2'],
    },
    turbine: {
      t: 'Gasturbine', k: 'Vier Stufen wandeln heißes Gas in Drehbewegung, 385 MW.',
      p: [
        'Jede Stufe hat einen feststehenden Leitschaufelkranz, der das Gas beschleunigt und umlenkt, und einen Laufschaufelkranz, der die Kraft auf die Welle überträgt.',
        'Die vier dicken Rohre außen um die Brennkammern führen Kühlluft. Sie zapfen den Verdichter auf halbem Weg an, wo die Luft schon Druck hat, aber noch viel kühler ist als das Heißgas. An der Turbine verteilt eine Sammelkammer sie rund um das Gehäuse, von dort strömt sie durch die hohlen Leitschaufeln und schützt sie vor der Hitze. Klappen in den Rohren regeln die Menge. Die erste Leitschaufelreihe und die Laufschaufeln bekommen ihre Kühlluft innen, direkt vom Verdichterende und durch den hohlen Läufer. Zahl und Lage der Rohre sind im Modell vereinfacht.',
        'Das Gas entspannt sich über vier Turbinenstufen und gibt dabei Energie an die Welle ab: genug für den Verdichter und netto rund 385 MW für den Generator. Es verlässt die Turbine mit etwa 625 °C.',
        'Allein, ohne Dampfteil, käme die Maschine auf rund 40 % Wirkungsgrad. Die übrigen 60 % stecken großteils im heißen Abgas, und genau das nutzt der Kessel dahinter.',
        'Die ganze Maschine wiegt rund 457 Tonnen, ist knapp 13 Meter lang und 5 Meter dick. Sie läuft synchron mit dem Netz, also genau 3.000 Umdrehungen pro Minute.',
      ],
      z: [['Leistung', 'ca. 385 MW brutto'], ['Turbinenstufen', '4, luftgekühlt'], ['Kühlung', 'nur Luft, außen über Rohre, innen durch den Läufer'], ['Abgas', '820 kg/s mit ca. 625 °C'], ['Wirkungsgrad allein', 'ca. 40 %'], ['Masse', 'ca. 457 t (Faltblatt SWD)']],
      q: ['swd', 'swk', 'sgt', 'kla'],
    },
    generator: {
      t: 'Generator', k: 'Ein Generator für beide Turbinen, bis 630 MW.',
      p: [
        'Gasturbine und Dampfturbine sitzen auf einem 50 Meter langen Wellenstrang, der Generator liegt in der Mitte. Das spart einen zweiten Generator samt Trafo. Im Modell ist das Gehäuse vorn aufgeschnitten, der innere Aufbau ist vereinfacht.',
        'Der Läufer ist ein Elektromagnet, der mit 3.000 U/min dreht. Im Ständer liegen drei Wicklungen, um 120 Grad versetzt. In jeder entsteht eine Wechselspannung mit 50 Hz, zusammen ergeben sie Drehstrom mit 21.000 Volt. Die Läuferwicklung wird sehr heiß und deshalb mit Wasserstoff gekühlt: Das Gas leitet Wärme rund siebenmal besser als Luft und bremst kaum. Die Ständerwicklung ist von Wasser durchflossen.',
        'Die schwere rotierende Masse hält die Netzfrequenz stabil. Bricht irgendwo Leistung weg, gibt sie in den ersten Sekunden Schwungenergie ab, bevor die Regelung eingreift.',
        'Drei dicke, cremefarbene Rohre führen den Drehstrom zum Blocktransformator, für jede Phase eines. Darin liegt ein Leiter aus Metall, umgeben von Luft. Die Streifen im Modell laufen deshalb um je ein Drittel versetzt.',
      ],
      z: [['Bauart', 'Drehstrom-Synchrongenerator, zweipolig'], ['Leistung', 'bis 630 MW'], ['Scheinleistung', '760 MVA'], ['Spannung', '21 kV, 50 Hz'], ['Kühlung', 'Läufer Wasserstoff, Ständer Wasser'], ['Maße', '13,3 × 4,5 × 3,8 m, 462 t']],
      q: ['swd', 'swk', 'pm'],
    },
    dampfturbine: {
      t: 'Dampfturbine', k: 'Rund 220 MW zusätzlich, ganz ohne zusätzlichen Brennstoff.',
      p: [
        'Die Maschine (Siemens SST5-5000) hat zwei Gehäuse: ein kombiniertes Hoch- und Mitteldruckgehäuse unter der blauen Schallhaube und einen zweiflutigen Niederdruckteil. Dort teilt sich der Dampf und strömt nach beiden Seiten, jede Flut hat 12,5 m² Austrittsfläche. Eine dicke Überströmleitung führt den Dampf über die Schallhaube vom Mitteldruck- zum Niederdruckteil.',
        'Frischdampf mit 600 °C und 170 bar strömt zuerst durch den Hochdruckteil, wird im Kessel noch einmal auf 600 °C aufgeheizt und läuft dann durch Mittel- und Niederdruckteil. Am Ende ist er nur noch rund 26 °C warm und hat etwa ein Dreißigstel des normalen Luftdrucks.',
        'Vier isolierte Leitungen verbinden Kessel und Turbine: Frischdampf, heiße Zwischenüberhitzung und Niederdruckdampf kommen an, die kalte Zwischenüberhitzung führt zurück zum Kessel. Sie liegen wie in der echten Halle an der Längswand unter einer Bühne. Ihr genauer Verlauf ist angenommen.',
        'Die Dampfturbine hängt über eine selbstschaltende Kupplung am Generator. Beim Anfahren läuft die Gasturbine zuerst allein, sobald genug Dampf da ist, holt die Dampfturbine auf und die Kupplung rastet von selbst ein.',
        'Über 8.100 Laufschaufeln sitzen auf dem Läufer, die längste in der letzten Stufe misst 1,15 Meter, die kürzeste vorn knapp 2,6 Zentimeter. Geh im Modell nah heran: Im HD/MD-Gehäuse siehst du die kurzen Hochdruck- und die etwas längeren Mitteldruckreihen, die gegeneinander laufen. Im ND-Teil wachsen die Schaufeln von der Mitte zu beiden Enden hin, weil der Dampf dort immer mehr Raum braucht.',
        'Zusammen wiegt die Dampfturbine 535 Tonnen.',
      ],
      z: [['Leistung', 'ca. 220 MW (Datenblatt), 212 MW (Typenschild)'], ['Frischdampf', '600 °C, 170 bar'], ['Abdampfdruck', '0,034 bar (Typenschild)'], ['Baujahr', '2014'], ['Zwischenüberhitzung', '600 °C, 35 bar'], ['Niederdruckdampf', '300 °C, 5 bar'], ['Bauart', 'SST5-5000, HD/MD kombiniert, ND zweiflutig'], ['Laufschaufeln', '8.166, längste 1.146 mm'], ['Masse', '535 t']],
      q: ['swd', 'sie', 'pm'],
    },
    kondensator: {
      t: 'Kondensator', k: 'Macht aus Abdampf wieder Wasser und erzeugt so den Sog hinter der Turbine.',
      p: [
        'Der Abdampf strömt über Tausende Rohre, in denen kaltes Kühlwasser fließt. Er kondensiert, und weil Wasser bei diesem Druck mehr als 30.000-mal weniger Platz braucht als der Dampf, entsteht ein starkes Vakuum. Je tiefer der Druck hier, desto mehr Arbeit holt die Turbine aus dem Dampf.',
        'Das Kühlwasser kommt in Düsseldorf aus dem Rhein, etwa 11 Kubikmeter pro Sekunde. Im Winter geht ein großer Teil der Wärme stattdessen über Heizkondensatoren ins Fernwärmenetz.',
        'Das Kühlwasser kommt und geht durch zwei sehr dicke Leitungen, jede fast drei Meter im Durchmesser. Sie enden an der blauen Wasserkammer am Kopf des Kondensators. Außerhalb der Halle laufen sie in Wirklichkeit unter dem Gelände bis zum Rhein, im Modell liegen sie zum Teil frei, ihr Verlauf ist angenommen. Innen liegen zwei Rohrbündel, unten sammelt sich das Kondensat im Hotwell.',
        'Das Kondensat pumpt die Anlage zurück in den Kessel. Der Wasser-Dampf-Kreislauf ist geschlossen.',
      ],
      z: [['Kühlwasser', 'ca. 11 m³/s (Rhein)'], ['Druck', '0,034 bar, rund 26 °C Kondensationstemperatur'], ['Heizkondensatoren', '9.200 m², 112 km Rohre']],
      q: ['swd'],
    },
    kessel: {
      t: 'Abhitzekessel', k: 'Nutzt die Abgaswärme: aus 625 °C werden unter 100 °C.',
      p: [
        'Das Abgas strömt waagerecht durch Wände aus senkrechten Rohren. Vorn, wo es am heißesten ist, liegen Überhitzer und Zwischenüberhitzer, die den Dampf auf 600 °C bringen. Dahinter folgen Verdampfer und ganz hinten die Vorwärmer für das Speisewasser.',
        'Drei Druckstufen (170, 35 und 5 bar) holen möglichst viel Wärme aus dem Abgas: Jede Stufe verdampft Wasser bei einer anderen Temperatur und passt sich so dem abkühlenden Gas an.',
        'Die Hochdruckstufe ist ein Zwangdurchlauf-Kessel (Benson): Das Wasser wird in einem Durchgang komplett verdampft, ohne dicke Trommel. Das macht ihn schnell, er verträgt rasches Anfahren. Mittel- und Niederdruck arbeiten mit Trommeln.',
        'Auf dem Dach sammeln quer liegende Rohre den Dampf aus den Rohrwänden. Von dort läuft er vorn am Kessel hinunter und weiter zur Dampfturbine. Außen am Gehäuse führen Fallrohre das Wasser aus den Trommeln wieder nach unten. Lage und Größe dieser Teile sind im Modell angenommen.',
      ],
      z: [['Bauart', 'Dreidruck, Zwischenüberhitzung, Benson-Hochdruckteil'], ['Heizfläche', '540.000 m²'], ['Rohre', 'ca. 18.600 Stück, 400 km'], ['Masse', 'ca. 6.000 t']],
      q: ['swd', 'pm'],
    },
    kamin: {
      t: 'Schornstein im Glasturm', k: 'Hier geht das abgekühlte Abgas ins Freie.',
      p: [
        'Was übrig bleibt, ist vor allem Stickstoff, Sauerstoff, Wasserdampf und CO₂. Ruß, Schwefel und Staub entstehen beim Erdgas praktisch nicht. Bei Volllast sind es gut 300 Gramm CO₂ pro Kilowattstunde Strom, mit Fernwärme gerechnet etwa 230.',
        'Das Abgas ist nur noch knapp 80 °C warm. Viel weiter lässt es sich kaum abkühlen, sonst würde an den letzten Kesselrohren Wasser aus dem Abgas kondensieren.',
        'Die weiße Fahne über dem Schornstein ist Wasserdampf, der an der kalten Luft zu feinen Tröpfchen kondensiert. An warmen Tagen ist sie kaum zu sehen, das Abgas selbst ist farblos.',
        'In Düsseldorf steht der Stahlschornstein (gut 8 Meter dick) in einem 58 Meter hohen Turm, dem „Stadtfenster“. Nach Osten und Westen ist er verglast, man schaut also durch ihn hindurch. Die Seiten sind geschlossen, im Südteil liegen Treppen, Aufzug und Technikräume. Unten umschließt ein Kasten den Abgaseintritt, oben ragt der Schornstein mit einer runden Plattform über das Dach. Auf 45 Metern liegt die Besucherebene, abends leuchtet der Turm grün.',
        'Messgeräte im Schornstein überwachen ständig Stickoxide und Kohlenmonoxid für die Behörde.',
      ],
      z: [['CO₂ bei Volllast', 'ca. 327 g/kWh (berechnet), 230 g/kWh mit Fernwärme'], ['Abgastemperatur', 'ca. 80 °C'], ['Glasturm', '58 m hoch, ca. 38 m breit, Besucherebene auf 45 m'], ['Schornstein', 'Ø ca. 8,4 m, Spitze ca. 63 m']],
      q: ['kwa', 'pm', 'bnw'],
    },
    speicher: {
      t: 'Fernwärme und Wärmespeicher', k: 'Bis 300 MW Wärme für Düsseldorf, gepuffert in einem 57-Meter-Tank.',
      p: [
        'Drei dicke Leitungen mit Heizdampf (bis 3,3 bar) führen von der Dampfturbine ins Mehrzweckgebäude nebenan. Dort stehen die Heizkondensatoren, in denen der Dampf das Fernwärmewasser auf über 95 °C erhitzt. Von dort fließt es in die Stadt, durch einen Düker unter dem Rhein auch in die linksrheinischen Stadtteile Heerdt und Oberkassel. Der Heizdampf kondensiert dabei, das Kondensat geht zurück in den Kreislauf.',
        'Statt die Restwärme mit Rheinwasser wegzukühlen, zapft der Block Dampf ab und heizt damit über Heizkondensatoren Wasser für das Fernwärmenetz. Die elektrische Leistung sinkt dabei auf rund 520 MW, die Brennstoffnutzung steigt aber auf 85 %.',
        'Im Mehrzweckgebäude stehen außerdem die Umwälzpumpen. Sie saugen das abgekühlte Wasser aus dem Rücklauf an und drücken es durch die Heizkondensatoren in den Vorlauf. Dazu kommen auf einer Bühne zwei liegende Druckhaltebehälter, die den Druck im Netz stabil halten, und eine Wasseraufbereitung für das Nachspeisewasser. Die Anordnung im Modell ist typisch für solche Stationen, nicht im Einzelnen belegt.',
        'Der Speicher fasst 35.000 Kubikmeter heißes Wasser, das sind rund 1.340 MWh. Damit kann das Kraftwerk Strom erzeugen, wenn er gebraucht wird, und die Wärme Stunden später liefern. Oder es bleibt bei viel Wind- und Sonnenstrom ganz aus, und der Tank heizt die Stadt.',
      ],
      z: [['Wärme', 'bis 300 MW'], ['Strom bei voller Wärmeabgabe', 'ca. 520 MW'], ['Speicher', '35.000 m³, ca. 1.340 MWh'], ['Tank', '57 m hoch, 30 m Durchmesser']],
      q: ['swd', 'pm', 'due'],
    },
    trafo: {
      t: 'Blocktransformator', k: 'Hebt die Generatorspannung von 21 auf 110 Kilovolt.',
      p: [
        'Der Generator liefert Drehstrom mit 21.000 Volt. Der Transformator setzt die Spannung auf 110.000 Volt hinauf, also gut auf das Fünffache. Bei gleicher Leistung fließt dann nur noch knapp ein Fünftel des Stroms, und die Leitungsverluste sinken mit dem Quadrat des Stroms auf etwa ein Siebenundzwanzigstel.',
        'Zwischen Generator und Trafo laufen gekapselte Stromschienen: drei dicke Aluminiumrohre, je eins pro Phase, jedes in einem eigenen Mantel. Darin fließen bei Volllast mindestens 16.000 Ampere je Phase. Im Trafo selbst kühlt Öl Wicklung und Kern, außen geben Radiatoren die Wärme ab.',
        'Der kleinere Transformator daneben versorgt das Kraftwerk selbst mit Strom.',
      ],
      z: [['Spannung', '21 kV auf 110 kV'], ['Scheinleistung des Generators', '760 MVA'], ['Strom je Phase (berechnet)', 'ab ca. 16.600 A bei 21 kV, ab ca. 3.100 A bei 110 kV'], ['Kühlung', 'Öl, Radiatoren mit Lüftern (typisch)']],
      q: ['swk', 'sie'],
    },
    eigen: {
      t: 'Eigenbedarf', k: 'Rund 10 MW verbraucht der Block bei Volllast selbst.',
      p: [
        'Auch ein Kraftwerk braucht Strom: für Speisewasser-, Kondensat- und Kühlwasserpumpen, für die Umwälzpumpen der Fernwärme, für Lüfter, Ölpumpen und die Leittechnik. Bei Volllast sind das rund 10 MW, also etwa 1,7 % der Leistung.',
        'Der Strom wird direkt hinter dem Generator abgezweigt. Ein eigener, kleinerer Transformator senkt die Spannung, eine Schaltanlage verteilt den Strom über Kabeltrassen an die Verbraucher. Die gelben Pfeile zeigen den Weg.',
        'Zum Vergleich: Ein Braunkohleblock braucht mehrere Prozent seiner Leistung selbst, weil dort Kohlemühlen, Gebläse und Rauchgasreinigung dazukommen. Beim Gas entfällt das.',
        'Die 10 MW nennt das Datenblatt der Stadtwerke. Standort der Schaltanlage und Kabelwege sind im Modell angenommen, gezeigt sind nur die größten Verbraucher.',
      ],
      z: [['Eigenbedarf bei Volllast', 'ca. 10 MW'], ['Anteil', 'ca. 1,7 % (berechnet)']],
      q: ['swd'],
    },

    gas: {
      t: 'Gasversorgung', k: 'Erdgas aus der Fernleitung, mit rund 42 bar.',
      p: [
        'In der Gasstation wird das Gas gefiltert, gemessen und vorgewärmt. Vorwärmen ist nötig, weil sich Gas beim Entspannen abkühlt, und weil warmes Gas den Wirkungsgrad leicht verbessert. Die Station steht auf der Rückseite der Anlage, eine schwarze Fachwerkbrücke trägt die Leitung über den Sockelbau in die Halle.',
        'Bei Volllast fließen rund 105.000 Kubikmeter pro Stunde. Ein Einfamilienhaus mit Gasheizung braucht im Jahr etwa 2.000 m³, der Block verbrennt das in gut einer Minute.',
        'Sinkt der Druck in der Fernleitung, hebt ihn ein Gasverdichter auf dem Gelände wieder an. Leitungen für brennbare Gase sind in Deutschland gelb gekennzeichnet.',
      ],
      z: [['Nötiger Gasdruck', '42 bar'], ['Verbrauch Volllast', 'ca. 105.000 m³/h'], ['Leistung im Gas', 'ca. 970 MW (berechnet)']],
      q: ['swd', 'sib'],
    },
    netz: {
      t: 'Netzanschluss', k: 'Drehstrom mit 110 Kilovolt für das Netz der Stadt.',
      p: [
        'Der Block speist in das 110-kV-Hochspannungsnetz der Netzgesellschaft Düsseldorf ein. Drehstrom braucht drei Leiter, einen je Phase. Die Spannungen sind um ein Drittel einer Schwingung versetzt, im Modell laufen die Streifen deshalb nacheinander. Der Verlauf der Leitung ist angenommen.',
        'Ein GuD-Block ist ein typisches Regelkraftwerk: Er kann nach kurzer Pause in etwa 40 Minuten von null auf Volllast fahren und seine Leistung um bis zu 35 MW pro Minute ändern. Ein normaler Start dauert knapp zwei Stunden. So füllt er Lücken, wenn Wind und Sonne fehlen.',
        'Neue Gaskraftwerke sollen in Deutschland wasserstofffähig gebaut werden, damit sie später ohne fossiles Gas laufen können.',
      ],
      z: [['Spannung', '110 kV, 50 Hz'], ['Laständerung', 'bis 35 MW/min'], ['Heißstart auf Volllast', 'ca. 40 min'], ['Normalstart auf Volllast', '116 min'], ['Eigenbedarf', 'ca. 10 MW']],
      q: ['swk', 'swd'],
    },
  },
};
GAS.src = ['swd', 'swk', 'pm'];

/* Vereinfachtes Betriebsmodell: Last in % von 595 MW netto (Siemens, Bundesnetzagentur). Brutto = netto + Eigenbedarf: 385 + 220 - 10 = 595 MW (Datenblatt SWD).
   Teillast-Wirkungsgrad grob nach typischen GuD-Kurven, Eigenbedarf in Teillast angenommen, Mindestlast 325 MW (55 %, Siemens),
   Heizwert Erdgas 9,2 kWh/m³ (aus 105.000 m³/h bei 61,5 %), CO₂ 201 g je kWh Gas. Darunter steht der Block. */
export const GAS_PN = 595;
export function gasBetrieb(l) {
  const x = l / 100, on = l >= 55;
  const eta = on ? 61.5 * (1 - 0.28 * Math.pow(1 - x, 1.6)) : 0;
  // auf ganze MW gerundet, damit Gasturbine + Dampfturbine - Eigenbedarf in der Anzeige immer die Nettoleistung ergibt
  const P = on ? Math.round(GAS_PN * x) : 0, eig = on ? Math.round(10 * (0.4 + 0.6 * x)) : 0, gt = Math.round((P + eig) * 385 / 605), dt = P + eig - gt, Q = on ? P / (eta / 100) : 0;
  return { l, on, P, gt, dt, eig, eta, Q, gas: Q * 1000 / 9.2, co2: on ? 201 / (eta / 100) : 0, tex: on ? 625 + 18 * (1 - x) : 0,
    pD: on ? 170 * (0.2 + 0.8 * x) : 0, hh: P * 1000 / 0.4,
    st: !on ? (l > 0 ? 'Unter Mindestlast: Block bleibt aus' : 'Stillstand') : x > 0.97 ? 'Volllast' : 'Teillast, Leitschaufeln gedrosselt' };
}
