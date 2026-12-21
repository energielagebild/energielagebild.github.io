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
};

export const WIND = {
  id: 'wind',
  name: 'Windenergieanlage an Land',
  modell: 'Nordex N163/5.X · Hybridturm 164 m',
  kurz: 'Ein typisches Neuprojekt in Deutschland: drei Blätter, Getriebe, doppelt gespeister Asynchrongenerator und Transformator oben in der Gondel. Klick auf ein Bauteil oder einen Punkt.',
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
        'Die Blätter sind um knapp 4 m vorgebogen und um 4° nach vorn geneigt (Konus). Unter Last biegen sie sich zum Turm hin, und so bleibt genug Abstand.',
        'Die rot-grau-roten Felder an den Spitzen (je 6 m) sind vorgeschrieben, weil die Anlage höher als 150 m ist.',
      ],
      z: [['Länge', '79,7 m'], ['Material', 'Glas- und kohlefaserverstärkter Kunststoff'], ['Masse', 'bis 26,9 t je Blatt'], ['Größte Blatttiefe', 'ca. 4,15 m (bei 10,3 m Radius)'], ['Blatttiefe bei 90 % Radius', '1,11 m'], ['Vorbiegung', 'ca. 3,95 m'], ['Spitzengeschwindigkeit', 'ca. 320 km/h bei 10,4 U/min (berechnet)'], ['Option', 'Hinterkantenkämme 0,3 bis 0,5 m gegen Schall']],
      q: ['tb', 'dim', 'tr', 'avv'],
    },
    nabe: {
      t: 'Nabe und Pitchsystem', k: 'Trägt die Blätter und dreht jedes einzeln in den passenden Winkel.',
      p: [
        'Die Nabe ist ein Gussteil. Jedes Blatt sitzt auf einem eigenen Drehlager und hat einen Elektromotor mit Planetengetriebe, der es um seine Längsachse dreht. Das heißt Pitch.',
        'Unterhalb des Nennwinds stehen die Blätter im Winkel mit dem besten Wirkungsgrad. Darüber drehen sie aus dem Wind und begrenzen die Leistung auf 5,7 MW. Zum Anhalten fahren sie auf 90° in die Fahnenstellung. Das ist die eigentliche Bremse der Anlage. Weil jedes Blatt einen eigenen Antrieb hat, ist sie dreifach vorhanden. Fällt der Strom aus, liefern Batterien in der Nabe die Energie.',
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
        'Ein Generator für 50 Hz braucht hohe Drehzahlen, der Rotor dreht aber langsam. Das Getriebe übersetzt deshalb um den Faktor 121,5: mehrere Planetenstufen, in denen sich Planetenräder um ein Sonnenrad drehen, und am Ende eine Stirnradstufe. Das Drehmoment sinkt dabei im selben Verhältnis.',
        'Das Getriebe ist das schwerste und wartungsintensivste Teil im Triebstrang. Bis zu 650 Liter Öl schmieren und kühlen es, und drei Filterstufen bis unter 5 µm halten Abrieb fern. Manche Hersteller, etwa Enercon, verzichten ganz darauf und bauen einen großen, langsam drehenden Ringgenerator ein.',
      ],
      z: [['Bauart', 'mehrstufiges Planetengetriebe plus Stirnradstufe'], ['Übersetzung', '1 : 121,5 (50-Hz-Netz)'], ['Öl', 'VG 320, max. 650 l mit Kühlkreis'], ['Filter', '50 µm, 10 µm, unter 5 µm'], ['Öltemperatur', 'max. ca. 77 °C']],
      q: ['tb'],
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
      ],
      z: [['Typ', 'doppelt gespeiste Asynchronmaschine, 6-polig, Schleifringe'], ['Spannung', '750 V'], ['Drehzahl', '650 bis 1.500 U/min'], ['Masse', 'ca. 10,6 t'], ['Schutzart', 'IP54'], ['Kühlung', 'Wasser/Luft']],
      q: ['tb'],
    },
    umrichter: {
      t: 'Umrichter', k: 'Leistungselektronik, die Drehzahl und Netzverhalten regelt.',
      p: [
        'Der Umrichter speist den Läufer des Generators und steuert damit Drehzahl, Wirkleistung und Blindleistung. So kann die Anlage dem Netz Spannung stützen: Der Leistungsfaktor lässt sich zwischen 0,90 untererregt und 0,90 übererregt einstellen.',
        'Bei Netzfehlern muss die Anlage am Netz bleiben und Blindstrom liefern, statt abzuschalten. Das verlangen die Netzanschlussregeln.',
      ],
      z: [['Anordnung', 'rotorseitig, zum Mittelspannungstrafo verbunden'], ['Kühlung', 'Wasser'], ['Leistungsfaktor', '0,90 untererregt bis 0,90 übererregt'], ['Nennstrom bei voller Blindleistung', '4.876 A bei 750 V']],
      q: ['tb'],
    },
    trafo: {
      t: 'Transformator', k: 'Hebt 750 V auf 20 bis 34 kV, schon oben in der Gondel.',
      p: [
        'Bei 750 V fließen fast 5.000 A. Dafür bräuchte man dicke Kupferkabel durch den ganzen Turm. Deshalb sitzt der Trafo in der Gondel und schickt den Strom mit 20, 30 oder 34 kV hinunter, bei einem Vierzigstel des Stroms.',
        'Statt Mineralöl ist er mit Ester gefüllt. Das ist biologisch abbaubar und brennt schwerer. Die Wärme gibt er über einen Ester/Wasser-Tauscher an den Kühler auf dem Dach ab.',
      ],
      z: [['Bemessungsleistung', '6.350 kVA'], ['Spannung', '750 V auf 20, 30 oder 34 kV'], ['Schaltgruppe', 'Dy5'], ['Wirkungsgrad', 'mind. 99,571 %'], ['Verluste', '3 kW Leerlauf, 70 kW Kurzschluss'], ['Masse', 'ca. 9 t']],
      q: ['tb'],
    },
    kuehlung: {
      t: 'Kühlung', k: 'Führt die Abwärme von Getriebe, Generator, Umrichter und Trafo ab.',
      p: [
        'Auch bei hohem Wirkungsgrad gehen einige Prozent der Leistung als Wärme verloren, bei Volllast also Hunderte Kilowatt. Ein Glykol-Wasser-Kreislauf sammelt sie ein und gibt sie über einen passiven Kühler auf dem Dach an den Wind ab, ohne eigene Lüfter.',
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
        'Nachts blinkt auf dem Dach das „Feuer W, rot“ (2 × 170 cd), und am Turm leuchten auf etwa 102 m sechs rote Dauerlichter. Seit 1. Januar 2025 ist die bedarfsgesteuerte Nachtkennzeichnung Pflicht: Die Lichter gehen nur an, wenn ein Flugzeug in 4 km Umkreis und bis 600 m darüber ist. Das spart bis zu 95 % der Blinkzeit.',
      ],
      z: [['Blattspitzen', '3 Felder à 6 m, rot-grau-rot'], ['Turm', 'roter Ring, 3 m, in 40 ± 5 m'], ['Gondel', 'roter Streifen, mind. 2 m'], ['Nachts Dach', '2 × 170 cd „Feuer W, rot“, 16 h USV'], ['Nachts Turm', '6 × 10 cd rot auf ca. 102 m'], ['BNK', 'Pflicht seit 1.1.2025 (§ 9 Abs. 8 EEG)']],
      q: ['avv', 'bnk'],
    },
    azimut: {
      t: 'Azimutsystem', k: 'Dreht die ganze Gondel in den Wind.',
      p: [
        'Zwischen Turm und Gondel sitzt ein großes Drehlager mit Zahnkranz. Sechs Elektromotoren mit Planetengetrieben greifen darin ein und drehen die Gondel mit etwa 0,4° pro Sekunde. Eine halbe Umdrehung dauert also gut sieben Minuten.',
        'Weil die Kabel durch den Turm laufen, darf sich die Gondel nicht beliebig oft in eine Richtung drehen. Nach einigen Umdrehungen dreht die Steuerung bei wenig Wind zurück und entdrillt die Kabel.',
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
        'Innen führen ein Aufzug und eine Leiter nach oben. Die Durchmesser im Modell sind geschätzt, der Hersteller nennt sie nicht.',
      ],
      z: [['Typ', 'TCS164, Beton-Stahl-Hybrid'], ['Nabenhöhe', '164 m'], ['Stahlsektionen', '2'], ['Max. Segmentlänge / -masse', '30 m / 80 t'], ['Höhengewinn 100 auf 164 m', 'ca. +10 % Wind, +34 % Leistung im Wind (berechnet, Exponent 0,2)']],
      q: ['tb', 'tr'],
    },
    fundament: {
      t: 'Fundament', k: 'Ein runder Betonteller mit 24 m Durchmesser hält die Anlage aufrecht.',
      p: [
        'Das Flachfundament muss vor allem das Kippen verhindern, denn der Schub auf den Rotor greift in 164 m Höhe an. Dagegen wirken das Eigengewicht von rund 1.870 t Beton und die Erde, die darüber geschüttet wird.',
        'Es reicht knapp einen Meter tief und ragt in der Mitte als Sockel heraus, auf dem der Turm steht. Bei weichem Boden kommen Pfähle darunter.',
      ],
      z: [['Durchmesser', '24,0 m'], ['Höhe', '2,80 m'], ['Sockel', '10,9 m Durchmesser'], ['Beton', 'ca. 748 m³ (C30/37, C40/50)'], ['Bewehrungsstahl', '101 t'], ['Einbindetiefe', '0,89 m']],
      q: ['fd'],
    },
    netz: {
      t: 'Netzanschluss', k: 'Im Turmfuß wird geschaltet, im Boden geht es zum Umspannwerk.',
      p: [
        'Im Turmfuß steht eine Mittelspannungsschaltanlage mit Vakuum-Leistungsschalter. Sie trennt die Anlage bei Fehlern vom Netz. Von dort läuft ein Erdkabel zum Umspannwerk des Windparks, wo der Strom meist auf 110 kV hochtransformiert wird.',
        'Die Anlage braucht auch selbst Strom für Steuerung, Heizung, Pitch und Azimut: im Mittel rund 15 kW, an einem Standort mit 6,5 m/s mittlerem Wind etwa 10 MWh im Jahr.',
      ],
      z: [['Schaltanlage', '24, 36 oder 40,5 kV, 630 A, SF₆-isoliert'], ['Leistungsschalter', 'Vakuum'], ['Eigenverbrauch', 'ca. 15 kW, ca. 10 MWh/Jahr']],
      q: ['tb'],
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
