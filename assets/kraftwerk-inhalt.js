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
  swd: ['Stadtwerke Düsseldorf, Datenblatt Block Fortuna (2017)', 'https://www.swd-ag.de/medien/dokumente/ueber-uns/erzeugung-standorte/datenblatt-fortuna-2017.pdf'],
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
  kurz: 'Ein typisches Neuprojekt in Deutschland: drei Blätter, Getriebe, doppelt gespeister Asynchrongenerator und Transformator oben in der Gondel. Die Streifen in der Luft zeigen, wie der Wind durch den Rotor strömt und dahinter langsamer wird. Klick auf ein Bauteil oder einen Punkt.',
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
        'Der Rotor nimmt dem Wind Energie ab, deshalb ist die Luft dahinter langsamer. Der Luftschlauch wird breiter und dreht sich gegen die Laufrichtung des Rotors. Ganz abbremsen kann man den Wind nicht, sonst käme keine Luft nach. Mehr als 59 % der Energie sind darum nicht zu holen (Betz-Grenze).',
        'Die Blätter sind um knapp 4 m vorgebogen und um 4° nach vorn geneigt (Konus). Unter Last biegen sie sich zum Turm hin, und so bleibt genug Abstand. Im Modell ist die Durchbiegung geschätzt.',
        'Die rot-grau-roten Felder an den Spitzen (je 6 m) sind vorgeschrieben, weil die Anlage höher als 150 m ist.',
      ],
      z: [['Länge', '79,7 m'], ['Material', 'Glas- und kohlefaserverstärkter Kunststoff'], ['Masse', 'bis 26,9 t je Blatt'], ['Größte Blatttiefe', 'ca. 4,15 m (bei 10,3 m Radius)'], ['Blatttiefe bei 90 % Radius', '1,11 m'], ['Vorbiegung', 'ca. 3,95 m'], ['Spitzengeschwindigkeit', 'ca. 320 km/h bei 10,4 U/min (berechnet)'], ['Option', 'Hinterkantenkämme 0,3 bis 0,5 m gegen Schall']],
      q: ['tb', 'dim', 'tr', 'avv'],
    },
    blattbau: {
      t: 'Blatt im Schnitt', k: 'Innen ist das Blatt hohl. Zwei Gurte und zwei Stege tragen fast die ganze Last.',
      p: [
        'Zum Hineinsehen liegt hier ein zweites Blatt auf der Lagerfläche, das zwischen 12 und 30 m geöffnet ist. Während des Betriebs läge dort keines.',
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
      z: [['Pitchlager', 'zweireihiges Vierpunktlager je Blatt'], ['Pitchantrieb', 'Elektromotor, Federdruckbremse, Planetengetriebe'], ['Notversorgung', 'Batterien'], ['Nabe ohne Spinner', 'max. 57 t, 5,25 × 4,64 × 4,0 m'], ['Spinner', 'ca. 5,7 m breit'], ['Achsneigung / Konus', '5° / 4°']],
      q: ['tb', 'tr'],
    },
    welle: {
      t: 'Rotorwelle und Hauptlager', k: 'Überträgt das Drehmoment des Rotors ins Getriebe und trägt dessen Gewicht.',
      p: [
        'Die Hauptwelle ist eine geschmiedete Hohlwelle aus Vergütungsstahl. Ein Pendelrollenlager nimmt das Gewicht des Rotors (rund 140 t) und den Schub des Windes auf. Das langsam drehende Drehmoment ist riesig: Bei Nennleistung und 10,4 U/min sind es rund 5,2 Millionen Newtonmeter, etwa 10.000-mal so viel wie bei einem kräftigen Automotor.',
        'Für Arbeiten in der Nabe lässt sich der Rotor über eine Arretierung im Lagergehäuse festsetzen.',
      ],
      z: [['Werkstoff', '42CrMo4 oder 34CrNiMo6, geschmiedet, hohl'], ['Hauptlager', 'Pendelrollenlager, fettgeschmiert'], ['Drehmoment bei Nennlast', 'ca. 5,2 MNm (berechnet: P/ω)'], ['Masse Triebstrang', 'max. 84,1 t']],
      q: ['tb', 'tr'],
    },
    getriebe: {
      t: 'Getriebe', k: 'Macht aus etwa 10 Umdrehungen pro Minute rund 1.250.',
      p: [
        'Ein Generator für 50 Hz braucht hohe Drehzahlen, der Rotor dreht aber langsam. Das Getriebe übersetzt deshalb um den Faktor 121,5: zwei Planetenstufen, in denen sich Planetenräder um ein Sonnenrad drehen, und am Ende eine Stirnradstufe. Das Drehmoment sinkt dabei im selben Verhältnis.',
        'So läuft es: Die Rotorwelle dreht den blauen Träger mit den Planetenrädern. Die rollen im feststehenden Hohlrad ab und treiben das Sonnenrad in der Mitte schneller an. Das ist zugleich der Antrieb der zweiten Stufe. Das große Stirnrad am Ende treibt dann das kleine Ritzel auf der schnellen Welle. Aus der Nähe läuft das Modell in zehnfacher Zeitlupe, sonst würde man die Zähne nicht erkennen.',
        'Das Getriebe ist das schwerste und wartungsintensivste Teil im Triebstrang. Bis zu 650 Liter Öl schmieren und kühlen es, und drei Filterstufen bis unter 5 µm halten Abrieb fern. Manche Hersteller, etwa Enercon, verzichten ganz darauf und bauen einen großen, langsam drehenden Ringgenerator ein.',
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
      t: 'Generator', k: 'Wandelt die Drehung in Strom mit 750 V.',
      p: [
        'Es ist ein doppelt gespeister Asynchrongenerator mit sechs Polen. Der Stator hängt direkt am Netz. Der Läufer bekommt über Schleifringe einen Strom mit einstellbarer Frequenz aus dem Umrichter. So liefert der Generator immer 50 Hz, obwohl er zwischen 650 und 1.500 U/min dreht, also bis zu 35 % langsamer oder 50 % schneller als die synchronen 1.000 U/min.',
        'Der Vorteil: Nur der Schlupfanteil der Leistung, grob ein Drittel, läuft über den Umrichter. Der kann deshalb kleiner und billiger sein als bei einem Vollumrichter.',
        'Im Schnitt siehst du außen den Ständer mit Blechpaket und Kupferwicklung, innen den Läufer und ganz hinten die drei Schleifringe mit den Bürsten.',
      ],
      z: [['Typ', 'doppelt gespeiste Asynchronmaschine, 6-polig, Schleifringe'], ['Spannung', '750 V'], ['Drehzahl', '650 bis 1.500 U/min'], ['Masse', 'ca. 10,6 t'], ['Schutzart', 'IP54'], ['Kühlung', 'Wasser/Luft']],
      q: ['tb'],
    },
    umrichter: {
      t: 'Umrichter', k: 'Leistungselektronik, die Drehzahl und Netzverhalten regelt.',
      p: [
        'Der Umrichter speist den Läufer des Generators und steuert damit Drehzahl, Wirkleistung und Blindleistung. So kann die Anlage dem Netz Spannung stützen: Der Leistungsfaktor lässt sich zwischen 0,90 untererregt und 0,90 übererregt einstellen.',
        'Achte auf die Streifen an den Läuferkabeln: Unter 1.000 U/min fließt Leistung aus dem Netz in den Läufer hinein, darüber liefert auch der Läufer Strom. Im Modell kippt die Richtung bei gut 8 m/s Wind.',
        'Bei Netzfehlern muss die Anlage am Netz bleiben und Blindstrom liefern, statt abzuschalten. Das verlangen die Netzanschlussregeln.',
      ],
      z: [['Anordnung', 'rotorseitig, zum Mittelspannungstrafo verbunden'], ['Kühlung', 'Wasser'], ['Leistungsfaktor', '0,90 untererregt bis 0,90 übererregt'], ['Nennstrom bei voller Blindleistung', '4.876 A bei 750 V']],
      q: ['tb'],
    },
    trafo: {
      t: 'Transformator', k: 'Hebt 750 V auf 20 bis 34 kV, schon oben in der Gondel.',
      p: [
        'Bei 750 V fließen fast 5.000 A. Dafür bräuchte man dicke Kupferkabel durch den ganzen Turm. Deshalb sitzt der Trafo in der Gondel und schickt den Strom mit 20, 30 oder 34 kV hinunter, bei einem Vierzigstel des Stroms.',
        'Statt Mineralöl ist er mit Ester gefüllt. Das ist biologisch abbaubar und brennt schwerer. Im Kessel stecken ein Eisenkern und drei Wicklungen, für jede Phase eine. Die Wärme gibt er über einen Ester/Wasser-Tauscher an den Kühler auf dem Dach ab.',
      ],
      z: [['Bemessungsleistung', '6.350 kVA'], ['Spannung', '750 V auf 20, 30 oder 34 kV'], ['Schaltgruppe', 'Dy5'], ['Wirkungsgrad', 'mind. 99,571 %'], ['Verluste', '3 kW Leerlauf, 70 kW Kurzschluss'], ['Masse', 'ca. 9 t']],
      q: ['tb'],
    },
    kuehlung: {
      t: 'Kühlung', k: 'Führt die Abwärme von Getriebe, Generator, Umrichter und Trafo ab.',
      p: [
        'Auch bei hohem Wirkungsgrad gehen einige Prozent der Leistung als Wärme verloren, bei Volllast also Hunderte Kilowatt. Ein Glykol-Wasser-Kreislauf sammelt sie ein und gibt sie über einen passiven Kühler auf dem Dach an den Wind ab, ohne eigene Lüfter. Die roten Leitungen sind warm, die blauen kommen gekühlt zurück.',
        'Im Winter heizt das System: Getriebeöl, Generator und Schaltschränke werden vor dem Start gewärmt. Betrieb ist zwischen −20 °C und +40 °C möglich.',
      ],
      z: [['Kühlmittel', 'Glykol-Wasser'], ['Rückkühler', 'passiv, Wasser/Luft, auf dem Dach'], ['Getriebe', 'Öl/Wasser-Tauscher mit Bypass'], ['Betriebstemperatur', '−20 bis +40 °C'], ['Eigenverbrauch', 'ca. 15 kW im Mittel']],
      q: ['tb'],
    },
    messung: {
      t: 'Windmessung', k: 'Zwei unabhängige Messsysteme auf dem Dach.',
      p: [
        'Die Anlage misst Windgeschwindigkeit und -richtung selbst. Ein System regelt, das zweite überwacht das erste. Daraus entscheidet die Steuerung, wann sie anläuft (ab 3 m/s), wohin sie die Gondel dreht und wann sie bei Sturm abschaltet (ab 26 m/s, wieder an bei 25,5 m/s).',
        'Weil der Rotor davor die Strömung verwirbelt, ist die Messung auf der Gondel ungenau. Die Leistung wird deshalb vor allem über Drehzahl und Pitch geregelt. Die Messung ist zum Ausrichten und Schützen da.',
      ],
      z: [['Systeme', '2, unabhängig'], ['Einschaltwind', '3 m/s'], ['Abschaltwind', '26 m/s'], ['Wiedereinschalten', '25,5 m/s']],
      q: ['tb'],
    },
    befeuerung: {
      t: 'Kennzeichnung und Befeuerung', k: 'Macht die Anlage für Flugzeuge sichtbar, bei Tag und bei Nacht.',
      p: [
        'Über 150 m Gesamthöhe schreibt die AVV Kennzeichnung vor: rot-grau-rote Blattspitzen, einen 3 m breiten roten Ring am Turm bei etwa 40 m und einen mindestens 2 m hohen roten Streifen um die Gondel.',
        'Nachts blinkt auf dem Dach das „Feuer W, rot“ (2 × 170 cd), und am Turm leuchten auf etwa 102 m sechs rote Dauerlichter. Seit 1. Januar 2025 ist die bedarfsgesteuerte Nachtkennzeichnung Pflicht: Die Lichter gehen nur an, wenn ein Flugzeug in 4 km Umkreis und bis 600 m darüber ist. Das spart bis zu 95 % der Blinkzeit. In der Nachtansicht fliegt deshalb alle halbe Minute ein Flugzeug vorbei und schaltet die Lichter ein, viel schneller als in echt.',
      ],
      z: [['Blattspitzen', '3 Felder à 6 m, rot-grau-rot'], ['Turm', 'roter Ring, 3 m, in 40 ± 5 m'], ['Gondel', 'roter Streifen, mind. 2 m'], ['Nachts Dach', '2 × 170 cd „Feuer W, rot“, 16 h USV'], ['Nachts Turm', '6 × 10 cd rot auf ca. 102 m'], ['BNK', 'Pflicht seit 1.1.2025 (§ 9 Abs. 8 EEG)']],
      q: ['avv', 'bnk'],
    },
    azimut: {
      t: 'Azimutsystem', k: 'Dreht die ganze Gondel in den Wind.',
      p: [
        'Zwischen Turm und Gondel sitzt ein großes Drehlager mit Zahnkranz. Sechs Elektromotoren mit Planetengetrieben greifen darin ein und drehen die Gondel mit etwa 0,4° pro Sekunde. Eine halbe Umdrehung dauert also gut sieben Minuten. Hier schwenkt die Gondel zur Ansicht deutlich schneller hin und her.',
        'Weil die Kabel durch den Turm laufen, darf sich die Gondel nicht beliebig oft in eine Richtung drehen. Sie hängen oben frei und bilden eine Schlaufe, damit sie sich verdrehen können. Nach einigen Umdrehungen dreht die Steuerung bei wenig Wind zurück und entdrillt die Kabel.',
      ],
      z: [['Antriebe', '6, je Motor mit Federdruckbremse und 4-stufigem Planetengetriebe'], ['Lager', 'zweireihiges Vierpunktlager'], ['Geschwindigkeit', 'ca. 0,4 °/s']],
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
        'An der Wand hängen die drei Kabel für die Mittelspannung. Der Strom fließt von oben nach unten zur Schaltanlage im Turmfuß.',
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
        'Die Anlage braucht auch selbst Strom für Steuerung, Heizung, Pitch und Azimut: im Mittel rund 15 kW, an einem Standort mit 6,5 m/s mittlerem Wind etwa 10 MWh im Jahr.',
      ],
      z: [['Schaltanlage', '24, 36 oder 40,5 kV, 630 A, SF₆-isoliert'], ['Leistungsschalter', 'Vakuum'], ['Eigenverbrauch', 'ca. 15 kW, ca. 10 MWh/Jahr']],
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
export function betrieb(v) {
  const R = 81.5, A = 20867, rho = 1.225, Pr = 5.7, iG = 121.5;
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

/* ===================== Photovoltaik: Ausschnitt eines Solarparks (ein Wechselrichter-Block) ===================== */
Object.assign(QUELLEN, {
  jk: ['JinkoSolar, Datenblatt Tiger Neo JKM560-580N-72HL4-BDV', 'https://jinkosolar.com/uploads/JKM560-580N-72HL4-BDV-F6-EN.pdf'],
  hw: ['Huawei, Datenblatt SUN2000-330KTL-H1', 'https://solar.huawei.com/de/products/sun2000-330ktl-h1/specs/'],
  k2: ['K2 Systems, PV-Freilandsystem N-Rack Kit', 'https://catalogue.k2-systems.com/media/c9/d7/7a/PV-Freilandsystem%20-%20K2%20N-Rack%20Kit.pdf'],
  zsw: ['ZSW, Flächeninanspruchnahme PV-Freiflächenanlagen, Update 2024', 'https://www.zsw-bw.de/fileadmin/user_upload/Flaecheninanspruchnahme_PV-FFA__Update_2024.pdf'],
  uba: ['UBA, Photovoltaik-Freiflächenanlagen (2026)', 'https://www.umweltbundesamt.de/themen/klima-energie/erneuerbare-energien/photovoltaik/photovoltaik-freiflaechenanlagen'],
  ise: ['Fraunhofer ISE, Aktuelle Fakten zur Photovoltaik in Deutschland (9.12.2026)', 'https://www.ise.fraunhofer.de/content/dam/ise/de/documents/publications/studies/aktuelle-fakten-zur-photovoltaik-in-deutschland.pdf'],
  catl: ['CATL EnerC+ 306, Containerspeicher (Produktdaten)', 'https://www.evlithium.com/energy-storage-system-solutions/catl-enerc-plus-306-bess-container.html'],
  kfw: ['KfW Research, Fokus Volkswirtschaft Nr. 555: Batteriespeicher (August 2026)', 'https://www.kfw.de/PDF/Download-Center/Konzernthemen/Research/PDF-Dokumente-Fokus-Volkswirtschaft/Fokus-2026/Fokus-Nr.-555-August-2026-Batteriespeicher.pdf'],
});

export const PV = {
  id: 'pv',
  name: 'Solarpark',
  modell: 'Ein Wechselrichter-Block · 676 Module',
  kurz: 'Ein Ausschnitt aus einer Freiflächenanlage: 26 Modultische mit je 26 Modulen, die auf einen Wechselrichter arbeiten. Große Parks bestehen aus Dutzenden solcher Blöcke. Klick auf ein Bauteil oder einen Punkt.',
  kpi: [['392', 'kWp', 'Modulleistung'], ['300', 'kW', 'Wechselrichter'], ['676', '', 'Module'], ['ca. 0,35', 'ha', 'Fläche']],
  fakten: [
    ['Flächenbedarf neuer Parks', '0,88 ha je MW (2024), 2006 noch rund 4 ha'],
    ['Ertrag neuer Anlagen', 'ca. 900 bis 1.100 kWh je kWp und Jahr'],
    ['Dieser Block im Jahr', 'ca. 370 MWh, Strom für gut 100 Haushalte (berechnet)'],
    ['Verhältnis DC zu AC', '1,31: mehr Module als Wechselrichterleistung'],
    ['Freiflächen-PV in Deutschland', 'knapp 40 GW auf rund 52.000 ha (Ende 2025)'],
  ],
  order: ['modul', 'gestell', 'string', 'wechselrichter', 'trafostation', 'wetter', 'zaun', 'netz'],
  inner: [],
  teile: {
    modul: {
      t: 'Solarmodul', k: 'Wandelt Licht direkt in Gleichstrom, ohne bewegliche Teile.',
      p: [
        'In jeder Zelle liegen zwei unterschiedlich dotierte Siliziumschichten aufeinander. An der Grenze entsteht ein elektrisches Feld. Trifft ein Photon mit genug Energie auf das Silizium (ab 1,12 eV Bandlücke), löst es ein Elektron. Das Feld trennt Elektron und Loch, und über die feinen Silberkontakte fließt Strom.',
        'Das Modul hat 144 halbe Zellen statt 72 ganzer. Halber Strom je Zellstreifen bedeutet ein Viertel der Leitungsverluste, denn die wachsen mit dem Quadrat des Stroms. Die Zellen sind N-Typ mit TOPCon-Rückseite, einer hauchdünnen Oxidschicht, die Ladungen weniger verloren gehen lässt.',
        'Es ist bifazial: Vorn und hinten sitzt Glas, auch die Rückseite fängt Licht, das vom Boden zurückgeworfen wird. Wärme kostet Leistung: pro Grad über 25 °C knapp 0,3 %. An einem Sommertag mit 60 °C heißen Zellen fehlen so rund 10 %.',
      ],
      z: [['Leistung', '580 Wp (Standard-Testbedingungen)'], ['Wirkungsgrad', '22,45 %'], ['Maße', '2.278 × 1.134 × 30 mm'], ['Masse', '32 kg'], ['Zellen', '144 Halbzellen, N-Typ monokristallin'], ['MPP-Spannung / -Strom', '42,59 V / 13,62 A'], ['Leerlaufspannung', '51,47 V'], ['Temperaturkoeffizient Leistung', '−0,29 % je K'], ['Rückseite', '80 ± 5 % der Vorderseite'], ['Glas', 'je 2,0 mm vorn und hinten'], ['Garantie', '30 Jahre, höchstens 0,4 % Verlust pro Jahr']],
      q: ['jk', 'ise'],
    },
    gestell: {
      t: 'Unterkonstruktion', k: 'Hält die Module im besten Winkel zur Sonne, ganz ohne Beton.',
      p: [
        'Zwei Module stehen hochkant übereinander auf einem Tisch, nach Süden geneigt um 20°. Das ist flacher als der Winkel mit dem höchsten Jahresertrag (gut 30°), aber die Reihen werfen kürzere Schatten und dürfen enger stehen. So passt mehr Leistung auf den Hektar.',
        'Die Pfosten aus verzinktem Stahl werden mit einer Ramme in den Boden getrieben. Nach 30 Jahren zieht man sie wieder heraus, die Fläche bleibt fast unversiegelt.',
        'Der Reihenabstand ist ein Kompromiss: Im Winter steht die Sonne mittags nur rund 15° hoch, dann schattet jede Reihe die nächste unten etwas ab. Mehr Abstand heißt weniger Verlust, aber mehr Fläche.',
      ],
      z: [['Anordnung', '2 Module hochkant übereinander (2P), 13 nebeneinander'], ['Neigung', '20° nach Süden'], ['Tischlänge', 'ca. 15 m'], ['Unterkante', 'ca. 0,8 m über dem Boden (Modell)'], ['Reihenabstand', 'ca. 7 m (Modell)'], ['Pfosten', 'verzinkter Stahl, gerammt, ca. 1,5 bis 2 m tief']],
      q: ['k2', 'zsw'],
    },
    string: {
      t: 'Strings und Solarkabel', k: '26 Module in Reihe ergeben gut 1.100 Volt Gleichspannung.',
      p: [
        'In Reihe addieren sich die Spannungen, der Strom bleibt gleich. Ein String aus 26 Modulen liefert im Bestpunkt rund 1.107 V und 13,6 A, also etwa 15 kW. Mehr Module gehen nicht: An einem kalten, klaren Wintermorgen steigt die Leerlaufspannung, und die 1.500 V, für die Module und Wechselrichter ausgelegt sind, dürfen nie überschritten werden.',
        'Jedes Modul hat in seiner Anschlussdose Bypass-Dioden. Wird ein Teil verschattet, leiten sie den Strom daran vorbei, statt dass der ganze String einbricht.',
        'Die Kabel sind doppelt isoliert und UV-fest. Sie laufen in Kabelrinnen unter den Tischen zum Wechselrichter, gesteckt mit wasserdichten Steckverbindern.',
      ],
      z: [['Module je String', '26 (ein String je Tisch)'], ['Strings je Wechselrichter', '26'], ['Spannung im Bestpunkt', 'ca. 1.107 V (berechnet)'], ['Leerlauf bei −10 °C', 'ca. 1.455 V, unter der Grenze von 1.500 V (berechnet)'], ['Strom', '13,6 A bei voller Sonne'], ['Kabel', 'Solarkabel 1 × 4 mm² (am Modul), meist 6 mm² weiter']],
      q: ['jk', 'hw'],
    },
    wechselrichter: {
      t: 'Wechselrichter', k: 'Macht aus Gleichstrom netzfähigen Wechselstrom.',
      p: [
        'Schnelle Leistungshalbleiter schalten die Gleichspannung tausende Male pro Sekunde um. Filter glätten daraus eine saubere Sinuskurve mit 50 Hz. Dabei geht nur gut ein Prozent verloren.',
        'Sechs MPP-Tracker suchen ständig den Punkt, an dem Spannung mal Strom am größten ist. Der verschiebt sich mit Licht und Temperatur. Der Tracker ändert die Spannung ein wenig und schaut, ob die Leistung steigt oder fällt.',
        'Der Wechselrichter ist bewusst kleiner als die Module. In der Mittagsspitze im Sommer regelt er ab (Clipping), dafür arbeitet er den Rest des Jahres näher an seiner Nennleistung. Er hält außerdem die Netzregeln ein: Er liefert Blindleistung zur Spannungshaltung und bleibt bei kurzen Netzfehlern am Netz.',
      ],
      z: [['Leistung', '300 kW, max. 330 kVA'], ['Wirkungsgrad', 'max. 99,0 %, europäisch gewichtet 98,8 %'], ['MPP-Tracker / Eingänge', '6 / 28'], ['DC-Spannung', '500 bis 1.500 V'], ['AC-Spannung', '800 V, dreiphasig'], ['Maße / Masse', '1.048 × 732 × 395 mm / 112 kg'], ['Schutzart / Kühlung', 'IP66 / Lüfter']],
      q: ['hw'],
    },
    trafostation: {
      t: 'Trafostation', k: 'Hebt 800 V auf Mittelspannung, damit der Strom weit kommt.',
      p: [
        'Bei gleicher Leistung sinkt der Strom, wenn die Spannung steigt, und mit ihm die Verluste im Kabel. Die Station setzt deshalb die 800 V der Wechselrichter auf 20 oder 30 kV hoch.',
        'Sie enthält eine Niederspannungsverteilung, in der die Kabel mehrerer Wechselrichter zusammenkommen, den Transformator und eine Mittelspannungsschaltanlage. Eine Station versorgt meist rund zehn Wechselrichter, im Modell ist es einer.',
      ],
      z: [['Spannung', '800 V auf 20 oder 30 kV'], ['Leistung', 'typisch 2,5 bis 3,5 MVA (Annahme)'], ['Bauform', 'Fertigteil aus Beton oder Stahl']],
      q: ['hw'],
    },
    wetter: {
      t: 'Wetterstation', k: 'Misst, wie viel Sonne ankommt, und prüft so die Anlage.',
      p: [
        'Ein Pyranometer in Modulneigung misst die Einstrahlung in W/m², ein Fühler hinten am Modul die Zelltemperatur. Daraus rechnet die Überwachung, was die Anlage liefern müsste.',
        'Das Verhältnis aus tatsächlichem und theoretischem Ertrag heißt Performance Ratio. Gute Anlagen schaffen im Jahresmittel 80 bis 90 %. Fällt der Wert in einem Block plötzlich ab, ist meist ein String gestört, ein Wechselrichter ausgefallen oder Schmutz und Schnee liegen auf den Modulen.',
      ],
      z: [['Messgrößen', 'Einstrahlung, Modul- und Lufttemperatur, Wind'], ['Performance Ratio', '80 bis 90 % im Jahresmittel'], ['Standard-Testbedingungen', '1.000 W/m², 25 °C Zelle']],
      q: ['ise'],
    },
    zaun: {
      t: 'Fläche und Zaun', k: 'Unter den Modulen wächst Wiese, oft artenreicher als vorher.',
      p: [
        'Ein Solarpark braucht heute weniger als einen Hektar je Megawatt, 2006 waren es noch rund vier. Grund sind bessere Module und engere Reihen.',
        'Zwischen und unter den Reihen wird meist Grünland angelegt und gemäht oder mit Schafen beweidet. Wird ein Acker zur extensiven Wiese, profitieren Insekten und Vögel. Der Zaun schützt vor Diebstahl, Durchlässe lassen Kleintiere passieren.',
      ],
      z: [['Flächenbedarf', '0,88 ha je MW (neue Parks 2024)'], ['In Deutschland', 'knapp 40 GW auf rund 52.000 ha, 0,15 % der Landesfläche'], ['Davon auf Acker', 'rund 55 %']],
      q: ['zsw', 'uba'],
    },
    netz: {
      t: 'Netzanschluss', k: 'Ein Erdkabel bringt den Strom zum Umspannwerk.',
      p: [
        'Von der Trafostation läuft ein Mittelspannungskabel zum Übergabepunkt. Große Parks haben ein eigenes Umspannwerk, das auf 110 kV hochtransformiert.',
        'Der Netzanschluss ist heute oft der Engpass: Viele Parks warten nicht auf Genehmigung oder Module, sondern auf einen freien Anschlusspunkt. Deshalb werden Solarparks immer öfter mit Batteriespeichern kombiniert, die den Mittagsstrom in den Abend verschieben.',
      ],
      z: [['Spannung', '20 oder 30 kV, im Umspannwerk 110 kV'], ['Stromgestehungskosten', 'ca. 4 bis 7 ct/kWh (neue Parks)']],
      q: ['ise'],
    },
  },
};

/* Vereinfachtes Betriebsmodell des PV-Blocks bei 20 °C Luft: Zelltemperatur über NOCT, Temperaturkoeffizient,
   3 % Verluste im DC-Teil, Wechselrichter 98,8 %, Begrenzung auf 300 kW. Modell, keine Ertragsrechnung. */
export function pvBetrieb(G) {
  const Ta = 20, kWp = 676 * 0.58, Tc = Ta + (45 - 20) / 800 * G;
  const fT = 1 - 0.0029 * (Tc - 25);
  const dc = G < 8 ? 0 : kWp * G / 1000 * fT * 0.97;
  const ac0 = dc * 0.988, clip = ac0 > 300, ac = G < 25 ? 0 : Math.min(300, ac0);
  const Ui = 26 * 42.59 * (1 - 0.0025 * (Tc - 25)), I = 13.62 * G / 1000;
  return { G, Tc, dc, ac, clip, eta: 22.45 * fT, U: G < 8 ? 0 : Ui, I, hh: ac / 0.4,
    st: G < 8 ? 'Nacht, Wechselrichter schläft' : G < 25 ? 'Zu wenig Licht, Wechselrichter wartet' : clip ? 'Wechselrichter begrenzt (Clipping)' : 'MPP-Tracking' };
}

/* ===================== Batteriespeicher: vier 20-Fuß-Container ===================== */
export const BATT = {
  id: 'batt',
  name: 'Batteriespeicher',
  modell: 'Vier LFP-Container · 8 MW / 16 MWh',
  kurz: 'Ein Großspeicher, wie er gerade überall in Deutschland entsteht: vier Batterie-Container, zwei Umrichter-Stationen mit Transformator, Leitwarte und Schaltanlage. Klick auf ein Bauteil oder einen Punkt.',
  kpi: [['8,1', 'MW', 'Leistung'], ['16,3', 'MWh', 'Speicher'], ['2', 'h', 'volle Leistung'], ['4', '', 'Container']],
  fakten: [
    ['Wirkungsgrad Laden und Entladen', 'ca. 85 bis 97 %, je nach Systemgrenze'],
    ['Reaktionszeit', 'Millisekunden bis wenige Sekunden'],
    ['Batterie-Großspeicher in Deutschland', 'rund 3 GW (Mitte 2026)'],
    ['Geplant bis Mitte 2030', 'rund 14 GW zusätzlich'],
    ['Netzanschluss-Anfragen 2024', 'rund 400 GW, davon etwa 25 GW zugesagt'],
  ],
  order: ['zelle', 'modul', 'rack', 'container', 'kuehlung', 'brandschutz', 'pcs', 'trafo', 'ems', 'netz'],
  inner: ['zelle', 'modul', 'rack'],
  teile: {
    zelle: {
      t: 'Batteriezelle', k: 'Speichert Energie, indem Lithium-Ionen zwischen zwei Elektroden wandern.',
      p: [
        'Beim Laden zieht der Strom Lithium-Ionen aus dem Kathodenmaterial Lithium-Eisenphosphat (LFP), sie wandern durch den Elektrolyten und lagern sich zwischen die Graphitschichten der Anode ein. Beim Entladen läuft es umgekehrt, und die Elektronen nehmen außen den Weg durchs Netz.',
        'LFP liefert weniger Energie pro Kilogramm als die Nickel-Zellen in vielen E-Autos, aber das spielt im Container keine Rolle. Dafür ist es billiger, kommt ohne Kobalt und Nickel aus, hält mehr Zyklen und gibt bei Überhitzung kaum Sauerstoff ab, brennt also schwerer.',
        'Die Spannung bleibt zwischen 10 und 90 % Ladung fast flach bei 3,3 V (Kurve unten). Das ist angenehm für die Technik, macht es aber schwer, den Ladezustand an der Spannung abzulesen. Das Batteriemanagement zählt deshalb jede Amperestunde mit.',
      ],
      z: [['Chemie', 'Lithium-Eisenphosphat (LFP) / Graphit'], ['Kapazität', '306 Ah'], ['Spannung', '3,2 V nominal, 2,5 bis 3,65 V'], ['Energie', '979 Wh'], ['Bauform', 'prismatisch, Aluminiumgehäuse']],
      q: ['catl'],
    },
    modul: {
      t: 'Batteriemodul', k: '104 Zellen in einem Gehäuse, mit Sensoren und Kühlplatte.',
      p: [
        'Je zwei Zellen sind parallel geschaltet, 52 solcher Paare in Reihe: 2P52S. So kommt ein Modul auf gut 166 V und rund 100 kWh.',
        'Jedes Modul misst die Spannung jedes Zellpaars und mehrere Temperaturen. Kleine Widerstände gleichen Zellen an, die voller sind als ihre Nachbarn (Balancing). Unter dem Modul liegt eine Platte, durch die Kühlflüssigkeit strömt.',
      ],
      z: [['Verschaltung', '2P52S, 104 Zellen'], ['Spannung', 'ca. 166 V (berechnet)'], ['Energie', 'ca. 102 kWh (berechnet)']],
      q: ['catl'],
    },
    rack: {
      t: 'Batterieschrank und BMS', k: 'Acht Module in Reihe ergeben 1.331 V.',
      p: [
        'Im Schrank sind acht Module in Reihe geschaltet. Oben sitzt die Hochvolt-Box mit Schützen, Sicherung und Strommessung, die den Schrank im Fehlerfall abwirft.',
        'Das Batteriemanagement (BMS) schätzt Ladezustand und Alterung, begrenzt Ströme bei Kälte oder Hitze und gibt der Leitwarte vor, wie viel Leistung gerade möglich ist. Fünf Schränke stehen in einem Container.',
      ],
      z: [['Module je Schrank', '8'], ['Spannung', '1.331 V nominal, 1.040 bis 1.500 V'], ['Schränke je Container', '5']],
      q: ['catl'],
    },
    container: {
      t: 'Batterie-Container', k: 'Ein 20-Fuß-Container mit gut 4 MWh, fertig verkabelt angeliefert.',
      p: [
        'Der Container kommt komplett aus der Fabrik: Batterien, Kühlung, Brandschutz und Steuerung sind eingebaut und geprüft. Auf der Baustelle wird er nur noch abgesetzt und angeschlossen.',
        'Er ist auf 0,5P ausgelegt: Er gibt seine Energie in zwei Stunden ab. Das ist typisch für neue Großspeicher in Deutschland. Die bisher gebauten schaffen im Mittel eher anderthalb Stunden.',
      ],
      z: [['Energie', '4.073 kWh'], ['Leistung', '2.037 kW (0,5P)'], ['Maße', '6.058 × 2.438 × 2.896 mm (20 Fuß)'], ['Masse', 'ca. 35,2 t'], ['Zellen', '4.160 (berechnet)']],
      q: ['catl', 'kfw'],
    },
    kuehlung: {
      t: 'Flüssigkühlung', k: 'Hält die Zellen bei Hitze und Frost im Wohlfühlbereich.',
      p: [
        'Zellen altern schnell, wenn sie heiß werden, und dürfen bei Frost kaum geladen werden. Ein Kältegerät an der Stirnseite kühlt ein Wasser-Glykol-Gemisch, das unter allen Modulen hindurchfließt. Im Winter heizt ein elektrischer Heizer.',
        'Flüssigkeit transportiert Wärme viel besser als Luft. So bleiben die Temperaturunterschiede zwischen den Zellen klein, und alle altern gleich schnell. Das ist wichtig, denn die schwächste Zelle begrenzt den ganzen Strang.',
      ],
      z: [['Kühlmittel', 'Wasser-Glykol'], ['Bauteile', 'Kältegerät, Heizer, Kühlplatten unter den Modulen']],
      q: ['catl'],
    },
    brandschutz: {
      t: 'Brandschutz', k: 'Vier Stufen gegen das Durchgehen einer Zelle.',
      p: [
        'Gefährlich ist der thermische Durchgang: Eine beschädigte Zelle erhitzt sich selbst, gast aus und kann Nachbarn anstecken. Gassensoren erkennen die ersten Ausgasungen, lange bevor Rauch entsteht.',
        'Dann greifen die Stufen nacheinander: Alarm und Abschalten, Lüften und Absaugen der brennbaren Gase, Löschen mit Aerosol im Frühstadium und zuletzt eine trockene Sprinklerleitung, über die die Feuerwehr den Container fluten kann. Druckentlastungsklappen im Dach verhindern, dass sich Gas explosionsartig entzündet.',
      ],
      z: [['Stufe 1', 'Gas- und Rauchmelder, Alarm'], ['Stufe 2', 'Lüftung und Rauchabzug'], ['Stufe 3', 'Aerosol-Löschanlage'], ['Stufe 4', 'trockene Sprinklerleitung zum Fluten']],
      q: ['catl'],
    },
    pcs: {
      t: 'Umrichter (PCS)', k: 'Lädt und entlädt: Gleichstrom der Batterie, Wechselstrom des Netzes.',
      p: [
        'Der Umrichter arbeitet in beide Richtungen. Er kann in Millisekunden von vollem Laden auf volles Entladen springen. Damit eignen sich Batterien besonders für Regelleistung, die die Netzfrequenz bei 50 Hz hält.',
        'Neuere Umrichter sind netzbildend: Sie folgen nicht nur der Netzspannung, sondern geben selbst Spannung und Frequenz vor, wie es bisher die schweren, drehenden Generatoren der Kraftwerke tun. Fallen diese weg, wird das immer wichtiger.',
      ],
      z: [['Richtung', 'bidirektional'], ['DC-Seite', '1.040 bis 1.500 V'], ['Leistung', 'je Station ca. 4 MW für zwei Container (Modell)']],
      q: ['catl', 'kfw'],
    },
    trafo: {
      t: 'Transformator', k: 'Verbindet die Niederspannung der Umrichter mit dem Mittelspannungsnetz.',
      p: [
        'Wie beim Solarpark hebt er die Spannung an, damit die Leitungsverluste klein bleiben. Weil ein Speicher in beide Richtungen fließt, arbeitet auch der Transformator mal hoch-, mal heruntertransformierend.',
        'Er sitzt mit Umrichter und Schaltanlage auf einem gemeinsamen Stahlrahmen. Diese Einheit kommt ebenfalls fertig aus der Fabrik.',
      ],
      z: [['Leistung', 'je Station ca. 4,2 MVA (Modell)'], ['Kühlung', 'Öl oder Ester, Kühlrippen']],
      q: ['catl'],
    },
    ems: {
      t: 'Leitwarte und Vermarktung', k: 'Entscheidet, wann geladen und wann verkauft wird.',
      p: [
        'Das Energiemanagement bekommt Fahrpläne vom Vermarkter. Der kauft Strom, wenn er billig ist, meist mittags bei viel Sonne, und verkauft am Abend. Das heißt Arbeitsgeschäft oder Arbitrage, etwa ein Viertel der Speicher in Deutschland verdient so.',
        'Ein großer Teil der Leistung steckt in der Regelleistung, für die der Speicher nur bereitstehen muss. Die dafür zugelassene Speicherleistung hat sich von 2024 bis 2026 ungefähr verdoppelt.',
      ],
      z: [['Erlöse', 'Day-Ahead, Intraday, Regelleistung'], ['Arbitrage', 'ca. ein Viertel der Speicherkapazität']],
      q: ['kfw'],
    },
    netz: {
      t: 'Schaltanlage und Netzanschluss', k: 'Ein Netzanschluss ist das knappste Gut.',
      p: [
        'Die Mittelspannungsschaltanlage verbindet die Stationen mit dem Kabel zum Umspannwerk und trennt bei Fehlern. Größere Speicher hängen direkt an 110 kV oder höher.',
        '2024 wurden in Deutschland rund 400 GW Speicher zum Anschluss angefragt, mehr als das Fünffache der Spitzenlast. Zugesagt wurden etwa 25 GW. Viele Projekte stehen deshalb bei Solar- oder Windparks, deren Anschluss sie mitnutzen.',
      ],
      z: [['Anfragen 2024', 'ca. 400 GW'], ['Zugesagt', 'ca. 25 GW']],
      q: ['kfw'],
    },
  },
};

/* LFP-Ruhespannung je Zelle über dem Ladezustand (typischer Verlauf, geglättet) */
const OCV = [[0, 2.9], [5, 3.15], [10, 3.22], [20, 3.26], [30, 3.285], [40, 3.29], [50, 3.295], [60, 3.3], [70, 3.315], [80, 3.33], [90, 3.34], [95, 3.36], [100, 3.45]];
export function ocv(s) { for (let i = 1; i < OCV.length; i++) if (s <= OCV[i][0]) { const [a, va] = OCV[i - 1], [b, vb] = OCV[i]; return va + (vb - va) * (s - a) / (b - a); } return 3.45; }
/* Speicherbetrieb: p = −1 (volles Laden) … +1 (volles Entladen), soc in %. Grenzen bei 5 und 95 %. */
export function speicher(p, soc) {
  const Pmax = 8.15, E = 16.3, eta1 = 0.94;
  let P = p * Pmax; // am Netz, + = Entladen
  if (P > 0 && soc <= 5) P = 0; if (P < 0 && soc >= 95) P = 0;
  const dc = P > 0 ? P / eta1 : P * eta1; // Batterieseite
  const Ucell = ocv(soc) - (dc * 1e6 / (20 * 1331) / 2) * 0.00025 * (P === 0 ? 0 : 1);
  const Irack = dc * 1e6 / 20 / (416 * Ucell);
  const st = p === 0 ? 'Bereit, keine Leistung' : P === 0 ? (p > 0 ? 'Leer: Entladen gestoppt' : 'Voll: Laden gestoppt') : P > 0 ? 'Entlädt ins Netz' : 'Lädt aus dem Netz';
  const rest = P === 0 ? null : P > 0 ? (soc - 5) / 100 * E / (dc) : (95 - soc) / 100 * E / (-dc);
  return { p, P, dc, soc, E: soc / 100 * E, Ucell, Irack, rest, st };
}

WIND.order = ['blatt', 'blattbau', 'nabe', 'welle', 'getriebe', 'bremse', 'generator', 'umrichter', 'trafo', 'kuehlung', 'messung', 'befeuerung', 'azimut', 'gondel', 'turm', 'turminnen', 'fundament', 'netz', 'kranplatz'];
WIND.inner = ['nabe', 'welle', 'getriebe', 'bremse', 'generator', 'umrichter', 'trafo', 'kuehlung', 'azimut'];
WIND.src = ['tb', 'dim']; PV.src = ['jk', 'hw', 'zsw']; BATT.src = ['catl', 'kfw'];

/* ===================== Gaskraftwerk: GuD-Block in Einwellenanordnung (Vorbild Düsseldorf-Lausward, Block Fortuna) ===================== */
export const GAS = {
  id: 'gas',
  name: 'Gas-und-Dampf-Kraftwerk',
  modell: 'GuD-Block nach Vorbild Lausward „Fortuna“ · 604 MW',
  kurz: 'Ein moderner GuD-Block: Die Gasturbine erzeugt zwei Drittel des Stroms, ihre 627 °C heißen Abgase machen im Abhitzekessel Dampf für die Dampfturbine. Beide treiben über eine Welle denselben Generator an. Klick auf ein Bauteil oder einen Punkt.',
  kpi: [['604', 'MW', 'elektrisch'], ['61,5', '%', 'Wirkungsgrad'], ['300', 'MW', 'Fernwärme'], ['50', 'm', 'Wellenstrang']],
  fakten: [
    ['Gasturbine / Dampfturbine', 'ca. 385 / 220 MW'],
    ['Erdgas bei Volllast', 'ca. 105.000 m³ pro Stunde'],
    ['Brennstoffnutzung mit Fernwärme', 'bis 85 %'],
    ['Laständerung', 'bis 55 MW pro Minute'],
    ['Mindestlast', 'ca. 325 MW (laut Siemens)'],
    ['In Betrieb seit', '2016'],
  ],
  order: ['halle', 'ansaug', 'verdichter', 'brennkammer', 'turbine', 'generator', 'dampfturbine', 'kondensator', 'kessel', 'kamin', 'speicher', 'trafo', 'gas', 'netz'],
  inner: ['verdichter', 'brennkammer', 'turbine', 'generator', 'dampfturbine', 'kondensator'],
  // Führung: in Reihenfolge des Energieflusses, gesprochen und als Untertitel
  tour: [
    { p: null, t: 'Überblick', s: 'Das Kraftwerk Lausward steht am Rheinhafen in Düsseldorf. Block Fortuna ist ein Gas-und-Dampf-Kraftwerk der Stadtwerke Düsseldorf und seit Anfang 2016 in Betrieb. Er liefert gut 600 Megawatt Strom und bis zu 300 Megawatt Fernwärme. Das Prinzip: Eine Gasturbine erzeugt Strom, und ihre heißen Abgase erzeugen Dampf für eine zweite Turbine.' },
    { p: 'gas', t: 'Gasversorgung', s: 'Das Erdgas kommt mit gut 40 bar aus der Fernleitung. In der Gasstation wird es gefiltert, gemessen und vorgewärmt. Bei Volllast verbraucht der Block rund 105.000 Kubikmeter pro Stunde. Das entspricht etwa dem Verbrauch eines Einfamilienhauses in fünfzig Jahren.' },
    { p: 'ansaug', t: 'Ansaughaus', s: 'Das Ansaughaus versorgt die Gasturbine mit Verbrennungsluft, bei Volllast rund 850 Kilogramm pro Sekunde. Die dreieckigen Hauben halten Regen ab. Dahinter entfernen Filter den Staub, weil Partikel die Schaufeln beschädigen würden.' },
    { p: 'verdichter', t: 'Verdichter', s: 'Der Verdichter presst die Luft in dreizehn Stufen auf etwa den zwanzigfachen Druck. Dabei erwärmt sie sich auf über 400 Grad.' },
    { p: 'brennkammer', t: 'Brennkammern', s: 'Sechzehn Brennkammern sind ringförmig um die Welle angeordnet. Darin verbrennt das Erdgas mit der verdichteten Luft bei rund 1.500 Grad. Das liegt über dem Schmelzpunkt der Turbinenschaufeln. Eine Keramikschicht und Kühlluft schützen das Metall.' },
    { p: 'turbine', t: 'Gasturbine', s: 'Das heiße Gas strömt durch vier Turbinenstufen und dreht die Welle mit 3.000 Umdrehungen pro Minute. Das entspricht der Netzfrequenz von 50 Hertz. Die Gasturbine vom Typ SGT5-8000H leistet etwa 385 Megawatt. Sie ist 13 Meter lang und wiegt 457 Tonnen. Das Abgas verlässt sie mit über 600 Grad.' },
    { p: 'kessel', t: 'Abhitzekessel', s: 'Der Abhitzekessel nutzt die Wärme des Abgases, um Dampf zu erzeugen. Das Abgas strömt an gut 18.000 Rohren vorbei, in denen Wasser verdampft und auf bis zu 600 Grad überhitzt wird. Aneinandergereiht sind die Rohre rund 400 Kilometer lang. Die Farben zeigen den Temperaturverlauf, von heiß in Rot bis kühl in Blau.' },
    { p: 'kamin', t: 'Schornstein im Glasturm', s: 'Nach dem Kessel hat das Abgas nur noch etwa 80 Grad. Es verlässt die Anlage über den Schornstein. Dieser steht in einem 58 Meter hohen Glasturm, der nachts grün beleuchtet ist.' },
    { p: 'dampfturbine', t: 'Dampfturbine', s: 'Der Dampf durchströmt nacheinander den Hochdruck-, den Mitteldruck- und den Niederdruckteil. Dabei sinkt sein Druck, und sein Volumen nimmt stark zu. Deshalb werden die Schaufeln zum Ende hin immer länger. Im Niederdruckteil strömt der Dampf von der Mitte aus nach beiden Seiten. Die Dampfturbine leistet rund 220 Megawatt.' },
    { p: 'kondensator', t: 'Kondensator', s: 'Der Kondensator liegt unter der Niederdruckturbine. Rheinwasser fließt durch die Kühlrohre, und der Dampf kondensiert an ihrer Außenseite. Dabei entsteht ein starker Unterdruck, der die Leistung der Turbine erhöht. Das Kondensat wird zurück in den Kessel gepumpt.' },
    { p: 'generator', t: 'Generator', s: 'Gasturbine, Dampfturbine und Generator sitzen auf einer gemeinsamen Welle. Sie ist rund 50 Meter lang. Der Generator wandelt die Drehbewegung in Strom um, bis zu 630 Megawatt. Er wiegt 462 Tonnen und wird mit Wasserstoff gekühlt, weil dieses Gas Wärme besonders gut abführt.' },
    { p: 'trafo', t: 'Transformator', s: 'Der Transformator erhöht die Spannung des Generators auf die Spannung des Stromnetzes. Bei höherer Spannung fließt für dieselbe Leistung weniger Strom. Dadurch sinken die Verluste in den Leitungen.' },
    { p: 'netz', t: 'Netzanschluss', s: 'Über die Leiterseile gelangt der Strom ins Netz. Der Block kann seine Leistung um bis zu 55 Megawatt pro Minute ändern. So gleicht er Schwankungen bei Wind- und Solarstrom aus.' },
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
        'Außen sind die Gebäude mit hellgrauen, silbern beschichteten Blechkassetten verkleidet. In festem Abstand von gut sechs Metern laufen schmale, dunkle Fugen vom Boden bis zum Dach. In ihnen sitzen LED-Leisten, nachts leuchten sie grün und zeichnen das Raster nach (Mond-Knopf am Modell). Drinnen fallen die blaue Schallhaube der Dampfturbine, gelbe Geländer und der gelbe Hallenkran auf. Komm näher heran, dann wird die Hülle im Modell durchsichtig.',
      ],
      z: [['Wellenstrang', 'ca. 50 m'], ['Gesamtgewicht Turbinen und Generator', 'ca. 1.450 t'], ['Halle (Modell)', 'ca. 64 × 34 m, 33 m hoch']],
      q: ['kwa', 'ing', 'sie', 'pm'],
    },
    ansaug: {
      t: 'Ansaughaus', k: 'Hier atmet die Gasturbine: rund 850 kg Luft pro Sekunde.',
      p: [
        'Die Turbine saugt etwa zweieinhalbmal so viel Luft an, wie zum Verbrennen nötig wäre. Der Überschuss kühlt die Verbrennungsgase so weit, dass die Schaufeln sie aushalten. Das Ansaughaus mit seinen weißen Wetterschutzhauben sitzt in Düsseldorf auf dem schwarzen Sockelbau an der Rückseite der Halle, ein Kanal führt die Luft quer durch die Halle zur Turbine.',
        'Mehrere Filterstufen holen Staub, Pollen und Salz aus der Luft. Schon eine dünne Schmutzschicht auf den Verdichterschaufeln kostet messbar Leistung. Schalldämpfer-Kulissen im Kanal fangen das Fauchen des Verdichters ab.',
        'Kalte Luft ist dichter: An einem Wintertag schafft die Turbine einige Prozent mehr Leistung als im Hochsommer.',
      ],
      z: [['Luftmenge', 'ca. 850 kg/s (aus Abgasmenge 869 kg/s minus Gas)'], ['Aufbau', 'Wetterschutz, Vorfilter, Feinfilter, Schalldämpfer']],
      q: ['sgt'],
    },
    verdichter: {
      t: 'Verdichter', k: '13 Stufen pressen die Luft auf rund das 20-Fache zusammen.',
      p: [
        'Jede Stufe besteht aus einem Kranz drehender Laufschaufeln, der die Luft beschleunigt, und einem feststehenden Leitschaufelkranz, der sie wieder abbremst. Dabei steigen Druck und Temperatur. Am Ende ist die Luft rund 450 °C heiß, nur durch das Verdichten.',
        'Vier Reihen Leitschaufeln lassen sich verstellen. Damit drosselt die Turbine bei Teillast die Luftmenge und hält ihre Abgastemperatur hoch, damit der Kessel weiter guten Dampf machen kann.',
        'Der Verdichter frisst etwa die Hälfte der Arbeit, die die Turbine leistet. Netto bleibt deshalb nur der Rest für den Generator.',
      ],
      z: [['Stufen', '13, davon 4 mit verstellbaren Leitschaufeln'], ['Druckverhältnis', 'ca. 19 bis 21 : 1'], ['Drehzahl', '3.000 U/min (Netzfrequenz)']],
      q: ['sgtp', 'h2'],
    },
    brennkammer: {
      t: 'Brennkammern', k: '16 Brennkammern im Kreis, über 1.500 °C heiß.',
      p: [
        'Die 16 Rohrbrennkammern sitzen schräg im Kreis um die Maschine: Der Brenner liegt außen und vorn, das Flammrohr zielt nach innen und hinten, ein Übergangsstück führt das heiße Gas genau vor die erste Leitschaufelreihe. Von außen sieht man nur die Brennerdeckel mit den Gasanschlüssen, die aus drei Verteilerringen gespeist werden.',
        'In jeder Brennkammer wird Erdgas mit Luft vorgemischt und mager verbrannt. Mager heißt: viel Luft, keine heißen Flammenspitzen. So entstehen wenig Stickoxide, unter 25 ppm, ganz ohne Katalysator.',
        'Am Eintritt in die Turbine ist das Gas rund 1.500 °C heiß. Das liegt über dem Schmelzpunkt der Schaufelwerkstoffe. Sie überleben nur, weil kühlere Luft aus dem Verdichter durch feine Kanäle in ihrem Inneren strömt und als Film über ihre Oberfläche gelegt wird, dazu kommt eine keramische Schutzschicht.',
        'Wasserstoff verbrennt schneller und heißer als Erdgas. Diese Brenner vertragen heute bis zu 30 Volumenprozent Wasserstoff. Für reinen Wasserstoff braucht es neue Brennkammern, die Hersteller arbeiten daran.',
      ],
      z: [['Anzahl', '16 Rohrbrennkammern, schräg im Kreis'], ['Gasstufen', 'Pilot und zwei Hauptstufen (Verteilerringe)'], ['Temperatur vor der ersten Schaufel', 'ca. 1.500 °C'], ['Stickoxide', '≤ 25 ppm bei 15 % O₂'], ['Wasserstoff', 'bis 30 Vol.-% beigemischt']],
      q: ['sgtp', 'pm', 'h2'],
    },
    turbine: {
      t: 'Gasturbine', k: 'Vier Stufen wandeln heißes Gas in Drehbewegung, 385 MW.',
      p: [
        'Jede Stufe hat einen feststehenden Leitschaufelkranz, der das Gas beschleunigt und umlenkt, und einen Laufschaufelkranz, der die Kraft auf die Welle überträgt. Außen am Gehäuse laufen dicke Kühlluftleitungen vom Verdichter zur Turbine.',
        'Das Gas entspannt sich über vier Turbinenstufen und gibt dabei Energie an die Welle ab: genug für den Verdichter und netto rund 385 MW für den Generator. Es verlässt die Turbine mit etwa 627 °C.',
        'Allein, ohne Dampfteil, käme die Maschine auf rund 40 % Wirkungsgrad. Die übrigen 60 % stecken großteils im heißen Abgas, und genau das nutzt der Kessel dahinter.',
        'Die ganze Maschine wiegt rund 457 Tonnen, ist knapp 13 Meter lang und 5 Meter dick. Sie läuft synchron mit dem Netz, also genau 3.000 Umdrehungen pro Minute.',
      ],
      z: [['Leistung', 'ca. 385 MW brutto'], ['Turbinenstufen', '4, luftgekühlt'], ['Abgas', '869 kg/s mit ca. 627 °C'], ['Wirkungsgrad allein', 'ca. 40 %'], ['Masse', 'ca. 457 t (Faltblatt SWD)']],
      q: ['swd', 'sgt'],
    },
    generator: {
      t: 'Generator', k: 'Ein Generator für beide Turbinen, bis 630 MW.',
      p: [
        'Gasturbine und Dampfturbine sitzen auf einem 50 Meter langen Wellenstrang, der Generator liegt in der Mitte. Das spart einen zweiten Generator samt Trafo.',
        'Der Läufer ist ein Elektromagnet, der mit 3.000 U/min dreht und in den Kupferstäben des Ständers eine Wechselspannung mit genau 50 Hz erzeugt. Sein Strom ist so stark, dass der Läufer mit Wasserstoff gekühlt wird: Das Gas führt Wärme siebenmal besser ab als Luft und bremst kaum. Die Ständerwicklung ist von Wasser durchflossen.',
        'Die schwere rotierende Masse hält die Netzfrequenz stabil. Bricht irgendwo Leistung weg, gibt sie in den ersten Sekunden Schwungenergie ab, bevor die Regelung eingreift.',
        'Drei dicke, cremefarbene Rohre führen den Strom zum Blocktransformator, für jede Phase eines. Darin liegt ein Leiter aus Metall, umgeben von Luft.',
      ],
      z: [['Bauart', 'Synchrongenerator, zweipolig'], ['Leistung', 'bis 630 MW'], ['Kühlung', 'Läufer Wasserstoff, Ständer Wasser'], ['Maße', '13,3 × 4,5 × 3,8 m, 462 t']],
      q: ['swd', 'pm'],
    },
    dampfturbine: {
      t: 'Dampfturbine', k: 'Gut 210 MW zusätzlich, ganz ohne zusätzlichen Brennstoff.',
      p: [
        'Die Maschine (Siemens SST5-5000) hat zwei Gehäuse: ein kombiniertes Hoch- und Mitteldruckgehäuse unter der blauen Schallhaube und einen zweiflutigen Niederdruckteil. Dort teilt sich der Dampf und strömt nach beiden Seiten, jede Flut hat 12,5 m² Austrittsfläche. Eine dicke Überströmleitung führt den Dampf über die Schallhaube vom Mitteldruck- zum Niederdruckteil.',
        'Frischdampf mit 600 °C und 170 bar strömt zuerst durch den Hochdruckteil, wird im Kessel noch einmal auf 600 °C aufgeheizt und läuft dann durch Mittel- und Niederdruckteil. Am Ende ist er kälter als 40 °C und hat weniger Druck als die Luft im Zimmer.',
        'Vier isolierte Leitungen verbinden Kessel und Turbine: Frischdampf, heiße Zwischenüberhitzung und Niederdruckdampf kommen an, die kalte Zwischenüberhitzung führt zurück zum Kessel. Sie liegen wie in der echten Halle an der Längswand unter einer Bühne. Ihr genauer Verlauf ist angenommen.',
        'Die Dampfturbine hängt über eine selbstschaltende Kupplung am Generator. Beim Anfahren läuft die Gasturbine zuerst allein, sobald genug Dampf da ist, holt die Dampfturbine auf und die Kupplung rastet von selbst ein.',
        'Über 8.100 Schaufeln sitzen in der Maschine, die längste in der letzten Stufe misst 1,15 Meter, die kürzeste vorn knapp 2,6 Zentimeter. Geh im Modell nah heran: Im HD/MD-Gehäuse siehst du die kurzen Hochdruck- und die etwas längeren Mitteldruckreihen, die gegeneinander laufen. Im ND-Teil wachsen die Schaufeln von der Mitte zu beiden Enden hin, weil der Dampf dort immer mehr Raum braucht.',
        'Zusammen wiegt die Dampfturbine 535 Tonnen.',
      ],
      z: [['Leistung', '212 MW (Typenschild), ca. 220 MW laut Datenblatt'], ['Frischdampf', '600 °C, 170 bar'], ['Abdampfdruck', '0,034 bar (Typenschild)'], ['Baujahr', '2014'], ['Zwischenüberhitzung', '600 °C, 35 bar'], ['Bauart', 'SST5-5000, HD/MD kombiniert, ND zweiflutig'], ['Schaufeln', '8.166, längste 1.146 mm'], ['Masse', '535 t']],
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
      t: 'Abhitzekessel', k: 'Nutzt die Abgaswärme: aus 627 °C werden unter 100 °C.',
      p: [
        'Das Abgas strömt waagerecht durch Wände aus senkrechten Rohren. Vorn, wo es am heißesten ist, liegen die Überhitzer, die den Dampf auf 600 °C bringen. Dahinter folgen Verdampfer und ganz hinten die Vorwärmer für das Speisewasser.',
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
        'Das Abgas ist nur noch knapp 80 °C warm. Kälter geht kaum: Sonst kondensiert Wasser im Kamin.',
        'In Düsseldorf steht der Stahlschornstein (gut 8 Meter dick) in einem 58 Meter hohen Turm, dem „Stadtfenster“. Nach Osten und Westen ist er verglast, man schaut also durch ihn hindurch. Die Seiten sind geschlossen, im Südteil liegen Treppen, Aufzug und Technikräume. Unten umschließt ein Kasten den Abgaseintritt, oben ragt der Schornstein mit einer runden Plattform über das Dach. Auf 45 Metern liegt die Besucherebene, abends leuchtet der Turm grün.',
        'Messgeräte im Schornstein überwachen ständig Stickoxide und Kohlenmonoxid für die Behörde.',
      ],
      z: [['CO₂ bei Volllast', 'ca. 327 g/kWh (berechnet), 230 g/kWh mit Fernwärme'], ['Abgastemperatur', 'ca. 80 °C'], ['Glasturm', '58 m hoch, ca. 38 m breit, Besucherebene auf 45 m'], ['Schornstein', 'Ø ca. 8,4 m, Spitze ca. 63 m']],
      q: ['kwa', 'pm', 'bnw'],
    },
    speicher: {
      t: 'Fernwärme und Wärmespeicher', k: 'Bis 300 MW Wärme für Düsseldorf, gepuffert in einem 57-Meter-Tank.',
      p: [
        'Drei dicke Leitungen mit Heizdampf (bis 3,2 bar) führen von der Dampfturbine ins Mehrzweckgebäude nebenan. Dort stehen die Heizkondensatoren, in denen der Dampf das Fernwärmewasser auf über 95 °C erhitzt. Das Wasser fließt unter dem Rhein hindurch in die Innenstadt.',
        'Statt die Restwärme mit Rheinwasser wegzukühlen, zapft der Block Dampf ab und heizt damit über Heizkondensatoren Wasser für das Fernwärmenetz. Der Strom-Wirkungsgrad sinkt dabei etwas, die Brennstoffnutzung steigt aber auf 85 %.',
        'Im Mehrzweckgebäude stehen außerdem die Umwälzpumpen mit Vor- und Rücklaufsammler, auf einer Bühne zwei liegende Druckhaltebehälter, die den Druck im Netz stabil halten, und eine Wasseraufbereitung für das Nachspeisewasser. Die Anordnung im Modell ist typisch für solche Stationen, nicht im Einzelnen belegt.',
        'Der Speicher fasst 35.000 Kubikmeter heißes Wasser, das sind rund 1.340 MWh. Damit kann das Kraftwerk Strom erzeugen, wenn er gebraucht wird, und die Wärme Stunden später liefern. Oder es bleibt bei viel Wind- und Sonnenstrom ganz aus, und der Tank heizt die Stadt.',
      ],
      z: [['Wärme', 'bis 300 MW'], ['Speicher', '35.000 m³, ca. 1.340 MWh'], ['Tank', '57 m hoch, 30 m Durchmesser']],
      q: ['swd', 'pm'],
    },
    trafo: {
      t: 'Blocktransformatoren', k: 'Heben die Generatorspannung auf Höchstspannung.',
      p: [
        'Der Generator liefert Strom bei einigen zehntausend Volt. Für den Weg ins Netz setzt der Transformator die Spannung um mehr als das Zehnfache hinauf. Bei gleicher Leistung fließt dann nur ein Bruchteil des Stroms, und die Leitungsverluste sinken mit dem Quadrat.',
        'Neben dem großen Blocktransformator steht ein kleinerer Eigenbedarfstransformator. Er versorgt Pumpen, Lüfter und Leittechnik des Kraftwerks selbst, rund 10 MW bei Volllast.',
        'Zwischen Generator und Trafo laufen gekapselte Stromschienen: drei dicke Aluminiumrohre, je eins pro Phase, jedes in einem eigenen Mantel. Im Trafo selbst kühlt Öl Wicklung und Kern, außen geben Radiatoren die Wärme ab.',
      ],
      z: [['Leistung', 'ca. 700 MVA (angenommen)'], ['Spannung', 'ca. 21 kV auf Höchstspannung (typisch)'], ['Kühlung', 'Öl, Radiatoren mit Lüftern']],
      q: ['sie', 'swd'],
    },
    gas: {
      t: 'Gasversorgung', k: 'Erdgas kommt mit 42 bar aus der Fernleitung.',
      p: [
        'In der Gasstation wird das Gas gefiltert, gemessen und vorgewärmt. Vorwärmen ist nötig, weil sich Gas beim Entspannen abkühlt, und weil warmes Gas den Wirkungsgrad leicht verbessert. Die Station steht auf der Rückseite der Anlage, eine schwarze Fachwerkbrücke trägt die Leitung über den Sockelbau in die Halle.',
        'Bei Volllast fließen rund 105.000 Kubikmeter pro Stunde. Ein Einfamilienhaus mit Gasheizung braucht im Jahr etwa 2.000 m³, der Block verbrennt das in gut einer Minute.',
        'Leitungen für Brenngas sind in Deutschland gelb gestrichen.',
      ],
      z: [['Druck am Eintritt', '42 bar'], ['Verbrauch Volllast', 'ca. 105.000 m³/h'], ['Leistung im Gas', 'ca. 980 MW (berechnet)']],
      q: ['swd'],
    },
    netz: {
      t: 'Netzanschluss', k: 'Über die Schaltanlage ins Höchstspannungsnetz.',
      p: [
        'Ein GuD-Block ist ein typisches Regelkraftwerk: Er kann in rund einer halben Stunde vom warmen Stillstand auf Volllast fahren und seine Leistung um bis zu 55 MW pro Minute ändern. So füllt er Lücken, wenn Wind und Sonne fehlen.',
        'Neue Gaskraftwerke sollen in Deutschland wasserstofffähig gebaut werden, damit sie später ohne fossiles Gas laufen können.',
      ],
      z: [['Laständerung', 'bis 55 MW/min'], ['Volllast nach Warmstart', 'unter 25 min'], ['Eigenbedarf', 'ca. 10 MW']],
      q: ['pm', 'swd'],
    },
  },
};
GAS.src = ['swd', 'pm', 'sgt'];

/* Vereinfachtes Betriebsmodell: Last in % von 604 MW. Teillast-Wirkungsgrad grob nach typischen GuD-Kurven, Mindestlast 325 MW (54 %, Siemens),
   Heizwert Erdgas 9,35 kWh/m³, CO₂ 201 g je kWh Gas. Darunter steht der Block. */
export function gasBetrieb(l) {
  const x = l / 100, on = l >= 54;
  const eta = on ? 61.5 * (1 - 0.28 * Math.pow(1 - x, 1.6)) : 0;
  const P = on ? 604 * x : 0, gt = P * 0.64, dt = P - gt, Q = on ? P / (eta / 100) : 0;
  return { l, on, P, gt, dt, eta, Q, gas: Q * 1000 / 9.35, co2: on ? 201 / (eta / 100) : 0, tex: on ? 627 + 18 * (1 - x) : 0,
    pD: on ? 170 * (0.2 + 0.8 * x) : 0, hh: P * 1000 / 0.4,
    st: !on ? (l > 0 ? 'Unter Mindestlast: Block bleibt aus' : 'Stillstand') : x > 0.97 ? 'Volllast' : 'Teillast, Leitschaufeln gedrosselt' };
}
