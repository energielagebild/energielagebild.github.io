/* Texte und Betriebsmodell zum Batteriespeicher (Vorbild Bollingstedt, Schleswig-Holstein) */
export const BATT_QUELLEN = {
  bspa: ['ECO STOR, Fallstudie Bollingstedt', 'https://www.eco-stor.de/case_study_bollingstedt'],
  bpm: ['ECO STOR, Pressemitteilung zum Spatenstich (22.4.2024)', 'https://www.eco-stor.de/Projektseite/Bollingstedt/BOL%20Spatenstich/Pressemitteilung%20Spatenstich%20Batteriespeicher%20Bollingstedt%20(22.04.24%20-%20released)%20f.pdf'],
  behh: ['Erneuerbare Energien Hamburg, Großbatteriespeicher in Norddeutschland', 'https://www.erneuerbare-energien-hamburg.de/de/blog/details/gro%C3%9Fbatteriespeicher-in-norddeutschland.html'],
  bsch: ['Cleanthinking, Anlagenschema des baugleichen Speichers Schuby', 'https://www.cleanthinking.de/batteriespeicher-schuby-uebertragungsnetz/'],
  bbyd: ['BYD, Datenblatt MC Cube', 'https://pub-mediabox-storage.rxweb-prd.com/exhibitor/document/exh-4f322dbb-7bd5-4a2a-9225-0ff08a6febbd/a464cbaf-223a-447e-b608-b867b77fae8d.pdf'],
  brwth: ['Gorsch u. a., Zerlegung einer BYD-Blade-Zelle, Cell Reports Physical Science (2025)', 'https://doi.org/10.1016/j.xcrp.2025.102453'],
  bsie: ['Siemens, Referenz Batteriespeicher Bollingstedt', 'https://references.siemens.com/de/reference/batteriespeicher-bollingstedt?id=40829'],
  bzrew: ['Transformer Technology, ZREW-Transformatoren für Bollingstedt', 'https://transformer-technology.com/germany-launches-largest-battery-storage-system-with-support-from-zrew-transformers-transformer-technology-news/'],
  kfw: ['KfW Research, Fokus Volkswirtschaft Nr. 555: Batteriespeicher (August 2026)', 'https://www.kfw.de/PDF/Download-Center/Konzernthemen/Research/PDF-Dokumente-Fokus-Volkswirtschaft/Fokus-2026/Fokus-Nr.-555-August-2026-Batteriespeicher.pdf'],
};

export const BATT = {
  id: 'batt',
  firmen: [['Entwickler', 'ECO STOR'], ['Batterien (abgeleitet)', 'BYD'], ['Schaltanlage und Leittechnik', 'Siemens'], ['Umspanntransformatoren', 'ZREW']],
  name: 'Batteriespeicher',
  modell: 'Vorbild Bollingstedt · 103,5 MW / 238 MWh',
  kurz: 'Der Speicher Bollingstedt in Schleswig-Holstein ging 2025 als damals größter Batteriespeicher Deutschlands ans Netz. 64 Batteriestationen stehen auf 1,2 Hektar, dazwischen 32 Wechselrichter, davor ein eigenes Umspannwerk. Klick auf ein Bauteil oder einen Punkt.',
  kpi: [['103,5', 'MW', 'Leistung'], ['238', 'MWh', 'Speicher'], ['212.992', '', 'Zellen'], ['89', '%', 'Wirkungsgrad']],
  fakten: [
    ['Geladen im Jahr 2025', '121.165 MWh'],
    ['Entladen im Jahr 2025', '107.806 MWh'],
    ['Verfügbarkeit 2025', '95,74 %'],
    ['Betrieb', 'bis zu zwei volle Zyklen am Tag'],
    ['Erwartete Lebensdauer der Zellen', '10 bis 15 Jahre'],
    ['Batterie-Großspeicher in Deutschland', 'rund 3,4 GW (Juni 2026)'],
  ],
  src: ['bspa', 'behh', 'bpm', 'bsch', 'kfw'],
  order: ['zelle', 'schichten', 'modul', 'rack', 'container', 'kuehlung', 'brandschutz', 'pcs', 'trafo', 'eigen', 'msv', 'ems', 'utrafo', 'netz', 'wand'],
  inner: ['modul', 'rack', 'kuehlung', 'brandschutz', 'pcs', 'trafo', 'msv', 'ems', 'utrafo'],
  teile: {
    zelle: {
      t: 'Batteriezelle', k: 'Das Herzstück: Hier wird der Strom gespeichert, 212.992-mal auf diesem Gelände.',
      p: [
        'Im Modell ist eine Zelle aufgeklappt, darunter liegt sie geschlossen. In der flachen Aluminiumhülle liegt ein Stapel aus hauchdünnen Blättern: abwechselnd die Anode (Kupferfolie mit Graphit) und die Kathode (Aluminiumfolie mit Lithium-Eisenphosphat). Dazwischen läuft im Zickzack der Separator, eine Kunststofffolie, die Kurzschluss verhindert und trotzdem Ionen durchlässt.',
        'Forschende haben eine solche BYD-Zelle zerlegt und 39 Anoden- und 38 Kathodenblätter gezählt. Außen liegt deshalb auf beiden Seiten eine Anode. Alle Kupferfahnen treffen sich links am Minuspol, alle Aluminiumfahnen rechts am Pluspol. Die Blätter sind im Modell vorn gekürzt und haben ein Fenster, in dem man die Metallfolie unter der Beschichtung sieht.',
        'Viele Blätter statt eines dicken Blocks haben einen einfachen Grund: Die Ionen kommen im Elektrolyten nur langsam voran. Je dünner die Schichten und je größer ihre Fläche, desto mehr Strom kann die Zelle liefern. Die flache Form gibt außerdem Wärme gut ab.',
        'Die Spannung bleibt über weite Strecken fast gleich bei etwa 3,3 V (Kurve unten). Der Ladezustand lässt sich daran kaum ablesen, deshalb zählt das Batteriemanagement jede Amperestunde mit.',
      ],
      z: [['Chemie', 'Lithium-Eisenphosphat (LFP) / Graphit'], ['Spannung', '3,2 V nominal'], ['Energie', 'ca. 1,12 kWh (berechnet)'], ['Kapazität', 'ca. 350 Ah (berechnet)'], ['Blätter der zerlegten Zelle', '39 Anoden, 38 Kathoden'], ['Zerlegte Zelle', '965 × 90 × 14 mm, 135 Ah, 2,7 kg'], ['Zelle im Modell', '960 × 160 × 20 mm (angenommen)']],
      q: ['behh', 'bbyd', 'brwth'],
    },
    schichten: {
      t: 'Blick zwischen die Elektroden', k: 'Ein Ausschnitt von 0,18 mm Dicke, rund 10.000-fach vergrößert.',
      p: [
        'Beim Entladen verlassen Lithium-Ionen die Graphitschichten der Anode, schwimmen durch den Elektrolyten und die Poren des Separators und lagern sich im Eisenphosphat der Kathode ein. Die Elektronen können den Elektrolyten nicht durchqueren. Sie müssen außen herum, durch die Nachbarzellen und den Wechselrichter, und dieser Umweg ist der nutzbare Strom.',
        'Beim Laden drückt der Wechselrichter die Elektronen zurück, und die Ionen wandern wieder in den Graphit. Stell den Regler unten um: Die Richtung kehrt sich im Modell um, und die grünen Punkte verteilen sich so auf beide Seiten, wie es dem Ladezustand entspricht. Ionen und Elektronen sind im Bild viel zu groß gezeichnet, sonst wären sie unsichtbar.',
        'Lithium-Eisenphosphat gibt bei Überhitzung kaum Sauerstoff ab. Deshalb geraten diese Zellen schwerer in Brand als solche mit Nickel und Kobalt. Dafür speichern sie weniger Energie je Kilogramm, was bei einem Speicher, der nie bewegt wird, kaum stört.',
        'Mit der Zeit bindet ein Film auf dem Graphit immer mehr Lithium. Die Zelle verliert Kapazität. In Bollingstedt erwägt man den Austausch, wenn noch 70 % übrig sind.',
      ],
      z: [['Kupferfolie', '10 µm'], ['Graphitschicht', '65 µm'], ['Separator', '12 µm'], ['LFP-Schicht', '70 µm'], ['Aluminiumfolie', '20 µm'], ['Zum Vergleich', 'ein Haar ist etwa 70 µm dick'], ['Schichtdicken', 'aus der zerlegten Zelle, im Modell maßstäblich'], ['Folien', 'in Wirklichkeit beidseitig beschichtet, hier nur eine Seite']],
      q: ['brwth', 'behh'],
    },
    modul: {
      t: 'Batteriemodul', k: 'Viele Zellen dicht an dicht, elektrisch in Reihe.',
      p: [
        'Vor dem offenen Schrank steht ein Modul ohne Deckel auf dem Montagewagen. Die Zellen stehen hochkant nebeneinander. Schmale Verbinder an den Enden schalten sie in Reihe: Der Pluspol der einen führt zum Minuspol der nächsten, die Spannungen addieren sich.',
        'Sensoren messen Spannungen und Temperaturen. Volle Zellen werden über kleine Widerstände an die anderen angeglichen, sonst würde die schwächste Zelle den ganzen Strang ausbremsen.',
        'Einzelne Batterieelemente lassen sich in Bollingstedt tauschen, ohne den ganzen Container zu ersetzen.',
      ],
      z: [['Zellen im Modell', '52 je Modul, 8 Module je Schrank (angenommen)'], ['Belegt ist', '416 Zellen je Schrank'], ['Spannung', 'ca. 166 V (berechnet)'], ['Energie', 'ca. 58 kWh (berechnet)']],
      q: ['behh', 'bbyd'],
    },
    rack: {
      t: 'Batterieschrank', k: '416 Zellen in Reihe ergeben gut 1.300 V.',
      p: [
        'Der Schrank ist die kleinste eigenständige Einheit. Alle 416 Zellen hängen hintereinander in einem einzigen Strang. Eine Hochvolt-Box mit Schützen, Sicherung und Strommessung trennt ihn im Fehlerfall ab, die übrigen Schränke laufen weiter.',
        'Das Batteriemanagement schätzt Ladezustand und Alterung, begrenzt den Strom bei Kälte oder Hitze und meldet der Leitwarte, wie viel Leistung gerade möglich ist.',
        'Hohe Spannung hält den Strom klein: Bei voller Leistung fließen je Schrank nur rund 160 A.',
      ],
      z: [['Typ', 'BYD MC Cube, passend zu Zellenzahl und Energie (abgeleitet)'], ['Energie', '466 kWh'], ['Leistung', 'bis 217 kW'], ['Spannung', '1.331 V nominal, 1.082 bis 1.498 V'], ['Maße', '1.130 × 1.203 × 2.521 mm'], ['Masse', 'ca. 3,8 t'], ['Anzahl', '512']],
      q: ['bbyd', 'behh'],
    },
    container: {
      t: 'Batteriestation', k: 'Acht Schränke in einem 20-Fuß-Rahmen.',
      p: [
        'Je vier Schränke stehen Rücken an Rücken an beiden Enden des Rahmens. In der Lücke dazwischen laufen die Gleichstromkabel zusammen. Alle Türen zeigen nach außen, niemand muss zur Wartung hineingehen.',
        '64 Stationen stehen in vier Reihen zu je 16. Zwischen ihnen bleiben gut zwei Meter frei, für die Wartung und damit ein Brand nicht so leicht überspringt. Zwei Stationen versorgen jeweils einen Wechselrichter.',
        'Wegen des Gewichts steht jede Station auf Betonfundamenten statt auf einer durchgehenden Platte.',
      ],
      z: [['Anzahl', '64'], ['Energie je Station', 'ca. 3,7 MWh'], ['Rahmenmaße', '6.058 × 2.438 × 2.896 mm (20 Fuß)'], ['Masse', 'rund 30 t (berechnet)'], ['Abstände', 'aus Luftbildern geschätzt']],
      q: ['behh', 'bsch', 'bbyd'],
    },
    kuehlung: {
      t: 'Kühlung', k: 'Hält alle Zellen auf ähnlicher Temperatur.',
      p: [
        'Beim Laden und beim Entladen gehen jeweils rund 5 bis 6 % der Energie verloren, fast alles als Wärme: in den Zellen, den Wechselrichtern, den Transformatoren und durch den Eigenverbrauch. Heiße Zellen altern schneller, und bei Frost dürfen sie kaum geladen werden. Jeder Schrank kann deshalb kühlen und heizen.',
        'Ein Wasser-Glykol-Gemisch strömt an den Modulen entlang und nimmt die Wärme mit. Das Kältegerät hinter dem Gitter oben in der Tür gibt sie an die Außenluft ab. Die Pfeile zeigen die Richtung: blau kalt hinein, rot warm zurück.',
        'Wichtiger als die absolute Temperatur ist, dass alle Zellen gleich warm sind. Dann altern sie gleich schnell.',
      ],
      z: [['Bauart', 'Flüssigkühlung'], ['Zulässige Außentemperatur', '−30 bis +55 °C'], ['Volle Leistung', 'von −15 bis +45 °C'], ['Geräusch je Schrank', 'höchstens 75 dB(A)'], ['Lage im Schrank', 'nach Fotos, Leitungen angenommen']],
      q: ['bbyd'],
    },
    brandschutz: {
      t: 'Brandschutz', k: 'Früh erkennen, abschalten, nicht überspringen lassen.',
      p: [
        'Gefürchtet ist das thermische Durchgehen: Eine beschädigte Zelle erhitzt sich selbst, gast aus und steckt Nachbarn an. Melder im Schrank sollen das früh bemerken. Dann trennen die Schütze den Strang, und ein Aerosol kann Flammen löschen. Die Reaktion in der Zelle selbst stoppt es nicht.',
        'Bricht dennoch ein Brand aus, zählt vor allem der Abstand. Die Feuerwehr kühlt dann in der Regel die Nachbarstationen und lässt die betroffene ausbrennen. Die Feuerwehr in Bollingstedt wurde in die Anlage eingewiesen, ein neues Fahrzeug brauchte sie nicht.',
      ],
      z: [['Im Schrank', 'Branderkennung und Alarm, Aerosol wahlweise'], ['Zellchemie', 'LFP, vergleichsweise schwer entflammbar'], ['Zwischen den Stationen', 'gut 2 m Abstand (aus Luftbild geschätzt)']],
      q: ['bbyd', 'bspa'],
    },
    pcs: {
      t: 'Wechselrichter', k: 'Übersetzt zwischen dem Gleichstrom der Batterie und dem Drehstrom des Netzes.',
      p: [
        'Leistungshalbleiter schalten tausendfach je Sekunde und formen aus der Gleichspannung Drehstrom: drei Wechselspannungen, die um je ein Drittel einer Schwingung (120°) versetzt sind. Drosseln glätten die Kurve. Beim Laden fließt die Energie andersherum, und dieselben Bauteile machen aus Drehstrom Gleichstrom.',
        'Die Anzeige über dem Gerät zeigt das stark verlangsamt, in Wirklichkeit sind es 50 Schwingungen je Sekunde. Die leuchtenden Streifen auf den Leitungen zeigen, wohin die Energie fließt: grün Gleichstrom, gelb Drehstrom bis 20 kV, orange 110 kV. Drehstrom braucht drei Leiter, deshalb liegen die gelben und orangen immer zu dritt und leuchten zeitlich versetzt.',
        'Zwischen vollem Laden und vollem Entladen vergehen nur Bruchteile einer Sekunde. Ein Gaskraftwerk braucht dafür Minuten. Deshalb eignen sich Batterien so gut, um die Netzfrequenz bei 50 Hz zu halten.',
        'Beim Handel bremst hier das Netz: In Bollingstedt muss sich die Leistung über 15 Minuten ändern statt wie üblich über 2,5 Minuten. Das Modell zeigt die Rampe nicht.',
      ],
      z: [['Anzahl', '32, je einer für zwei Stationen'], ['Leistung', 'je ca. 3,2 MW (berechnet)'], ['Gleichstromseite', '1.082 bis 1.498 V, wie der Batterieschrank'], ['Drehstromseite', 'einige Hundert Volt, 50 Hz'], ['Innenaufbau im Modell', 'vereinfacht, Hersteller nicht genannt']],
      q: ['bpm', 'bspa', 'bsch', 'bbyd'],
    },
    trafo: {
      t: 'Mittelspannungstransformator', k: 'Hebt die Spannung direkt neben dem Wechselrichter auf 20.000 V.',
      p: [
        'Hinter dem Wechselrichter liegen nur einige Hundert Volt an. Damit durch die Kabel keine Tausende Ampere fließen müssen, sitzt der Transformator auf demselben Stahlrahmen, nur einen Schritt entfernt.',
        'Drei Wicklungspaare auf einem Eisenkern, eines je Phase, übertragen die Leistung über das Magnetfeld, ohne leitende Verbindung. Das Öl isoliert und trägt Wärme zu den Kühlrippen. Der graue Schrank daneben schaltet das 20-kV-Kabel.',
      ],
      z: [['Anzahl', '32'], ['Oberspannung', '20 kV'], ['Leistung', 'je mindestens 3,2 MVA (berechnet)'], ['Kühlung', 'Öl mit Kühlrippen']],
      q: ['bsch', 'bsie'],
    },
    eigen: {
      t: 'Eigenversorgung', k: 'Auch ein Speicher braucht selbst Strom.',
      p: [
        'Kühlung, Heizung, Lüfter, Steuerung und Beleuchtung laufen auch dann, wenn der Speicher gerade nur wartet. Die blauen Stationen zwischen den Wechselrichtern verteilen dafür Niederspannung an ihre Nachbarn.',
        'Dieser Verbrauch zählt zu den Gründen, warum aus 100 geladenen Kilowattstunden am Netzanschluss 89 wieder herauskommen.',
      ],
      z: [['Anzahl', '8 nach Anlagenschema'], ['Versorgt', 'Kühlung, Steuerung, Melder, Licht'], ['AC-Wirkungsgrad gesamt', 'rund 89 %']],
      q: ['bsch', 'bspa'],
    },
    msv: {
      t: 'Mittelspannungsschaltanlage', k: 'Sammelt die Kabel aller Wechselrichter und schützt sie.',
      p: [
        'In den blauen Gebäuden neben dem Umspannwerk kommen die 20-kV-Kabel an. Leistungsschalter trennen einen Abschnitt bei einem Kurzschluss in Sekundenbruchteilen. Der Rest läuft weiter.',
        'Im Modell sammeln vier Felder je Block die Kabel von je vier Wechselrichtern, ein Feld führt zum Umspanntransformator. Ein einziges Kabel wäre zu wenig: Bei voller Leistung fließen je Block rund 1.500 A.',
        'Früher füllte man solche Anlagen mit Schwefelhexafluorid, dem stärksten bekannten Treibhausgas. Hier isoliert gereinigte Luft.',
      ],
      z: [['Typ', 'Siemens NXPLUS C 24, ohne F-Gase'], ['Felder', '14 insgesamt, im Modell 7 je Block'], ['Belegung und Kabelwege', 'angenommen'], ['Bemessungsspannung', '24 kV'], ['Abgänge', 'bis 2.000 A']],
      q: ['bsie', 'bsch'],
    },
    ems: {
      t: 'Leitwarte und Vermarktung', k: 'Entscheidet, wann geladen und wann verkauft wird.',
      p: [
        'Der Speicher fährt ohne Personal vor Ort. Das Energiemanagement bekommt Fahrpläne vom Vermarkter: laden, wenn viel Wind- oder Solarstrom die Preise drückt, entladen am Morgen und am Abend. Das ist die Arbitrage.',
        'Ein zweites Geschäft ist die Regelleistung. Dafür hält der Speicher Leistung bereit und reagiert von selbst, wenn die Netzfrequenz abweicht. Das Umspannwerk ist über Schutz- und Leittechnik angebunden.',
        'Mit dem Regler unten spielst du selbst Vermarkter. Eine Sekunde entspricht dabei einer Minute.',
      ],
      z: [['Erlöse', 'Day-Ahead, Intraday, Regelleistung'], ['Leittechnik', 'Siemens SICAM 8, Schutz SIPROTEC 5'], ['Reicht für', 'rechnerisch 170.000 Haushalte, zwei Stunden lang']],
      q: ['bsie', 'bpm', 'kfw'],
    },
    utrafo: {
      t: 'Umspanntransformator', k: 'Der letzte Schritt von 20.000 auf 110.000 V.',
      p: [
        'Zwei große Öltransformatoren verbinden je einen Block mit dem Hochspannungsnetz. In der Innenansicht siehst du den Eisenkern mit drei Schenkeln und die Wicklungen: innen die dicke für 20 kV, außen die feine für 110 kV.',
        'Der Zylinder obenauf ist das Ausdehnungsgefäß. Erwärmt sich das Öl, dehnt es sich dorthin aus. Tritt Öl aus, fängt es die Betonwanne darunter auf.',
        'An den Seiten hängen Kühler. Mit laufenden Lüftern darf der Transformator 63 statt 50 MVA übertragen. Jeder der beiden Blöcke leistet knapp 52 MW, bei voller Leistung werden die Lüfter also gebraucht.',
      ],
      z: [['Anzahl', '2, einer je Block'], ['Leistung', '50/63 MVA'], ['Spannung', '110/20 kV'], ['Hersteller', 'ZREW, Polen'], ['Maße und Innenaufbau', 'nach Fotos geschätzt, vereinfacht']],
      q: ['bzrew', 'bsie'],
    },
    netz: {
      t: 'Umspannwerk und Netzanschluss', k: 'Hier geht es ins 110-kV-Netz von Schleswig-Holstein Netz.',
      p: [
        'Unter freiem Himmel isoliert die Luft, deshalb stehen die Geräte weit auseinander auf hohen Stützen. Vom Netz zum Transformator folgen aufeinander: Kabelendverschluss, Spannungswandler, Trennschalter, Leistungsschalter, Stromwandler und Überspannungsableiter.',
        'Der Leistungsschalter unterbricht auch Kurzschlussströme. Der Trennschalter schafft danach eine sichtbare Lücke, damit gefahrlos gearbeitet werden kann. Im Modell ist er geschlossen, denn der Speicher ist in Betrieb.',
        'Spannungswandler und Überspannungsableiter liegen nicht im Stromweg. Sie zweigen von der Leitung zur Erde ab: Der eine misst, der andere leitet Blitzspannungen ab.',
        'Der Anschluss ist oft das knappste Gut. 2024 wurden in Deutschland rund 400 GW Speicher angefragt und etwa 25 GW zugesagt.',
      ],
      z: [['Spannung', '110 kV'], ['Schaltfelder', '2, eines je Block'], ['Netzbetreiber', 'Schleswig-Holstein Netz'], ['Reihenfolge der Geräte', 'üblicher Aufbau, nach Foto zugeordnet'], ['Anfragen 2024', 'ca. 400 GW, zugesagt ca. 25 GW']],
      q: ['bpm', 'bsie', 'kfw'],
    },
    wand: {
      t: 'Schallschutz und Blitzschutz', k: 'Eine sechs Meter hohe Wand hält das Brummen auf dem Gelände.',
      p: [
        'Eine Batterie arbeitet lautlos, ihre Lüfter und Transformatoren nicht. Die grüne Wand umschließt das Batteriefeld auf drei Seiten. Drinnen klingt es nach einem leisen Brummen, draußen ist die Umgebung lauter.',
        'Die schlanken Masten zwischen den Reihen fangen Blitze ab, bevor sie in einen Container einschlagen, und leiten sie in die Erde.',
      ],
      z: [['Höhe der Wand', '6 m'], ['Fläche der Anlage', 'rund 1,2 ha'], ['Lage und Zahl der Masten', 'nach Fotos geschätzt']],
      q: ['behh', 'bspa'],
    },
  },
};

/* Ruhespannung einer LFP-Zelle über dem Ladezustand (typischer Verlauf, geglättet) */
const OCV = [[0, 2.9], [5, 3.15], [10, 3.22], [20, 3.26], [30, 3.285], [40, 3.29], [50, 3.295], [60, 3.3], [70, 3.315], [80, 3.33], [90, 3.34], [95, 3.36], [100, 3.45]];
function ocv(s) { for (let i = 1; i < OCV.length; i++) if (s <= OCV[i][0]) { const [a, va] = OCV[i - 1], [b, vb] = OCV[i]; return va + (vb - va) * (s - a) / (b - a); } return 3.45; }

/* Speicherbetrieb: p = −1 (volles Laden) bis +1 (volles Entladen), soc in %. Grenzen bei 5 und 95 % (angenommen).
   89 % Wirkungsgrad über Laden und Entladen, je Richtung also die Wurzel daraus. Innenwiderstand je Zelle 0,35 mΩ (angenommen). */
export const PMAX = 103.5, ENERGIE = 238, STRAENGE = 512, ZELLEN = 416;
export function speicher(p, soc) {
  const eta1 = Math.sqrt(0.89); let P = p * PMAX; // am Netz, + = Entladen
  if ((P > 0 && soc <= 5) || (P < 0 && soc >= 95)) P = 0;
  const dc = P > 0 ? P / eta1 : P * eta1; // Batterieseite
  const Irack = dc * 1e6 / STRAENGE / (ZELLEN * ocv(soc)), Ucell = ocv(soc) - Irack * 0.00035;
  const st = p === 0 ? 'Bereit, keine Leistung' : P === 0 ? (p > 0 ? 'Untere Grenze (5 %) erreicht, Entladen gestoppt' : 'Obere Grenze (95 %) erreicht, Laden gestoppt') : P > 0 ? 'Entlädt ins Netz' : 'Lädt aus dem Netz';
  const rest = P === 0 ? null : (P > 0 ? soc - 5 : 95 - soc) / 100 * ENERGIE / Math.abs(dc);
  return { p, P, dc, soc, E: soc / 100 * ENERGIE, Ucell, Irack, rest, st };
}

const zahl = (x, d = 0) => x.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
BATT.ctl = {
  label: 'Fahrplan: laden oder entladen', min: -100, max: 100, step: 5, value: 60, out: (v) => (v === 0 ? 'Pause' : (v < 0 ? 'Laden ' : 'Entladen ') + zahl(Math.abs(v)) + ' %'),
  live: true, soc: 70,
  state(v) { return speicher(v / 100, this.soc); },
  // Zeitraffer: 1 s auf der Seite sind 1 min im Speicher
  step(v, dt) { const s = speicher(v / 100, this.soc); this.soc = Math.max(0, Math.min(100, this.soc - s.dc * dt / 60 / ENERGIE * 100)); return s; },
  curve: { x: [0, 100], y: [2.9, 3.5], xt: [0, 20, 40, 60, 80, 100], yt: [[3.3, '3,3 V']], f: (s) => ocv(s), mark: (b) => [b.soc, ocv(b.soc)], aria: 'Ruhespannung einer LFP-Zelle über dem Ladezustand in Prozent' },
  read: (b) => ({ rows: [
    ['Leistung', (b.P > 0 ? '+' : '') + zahl(b.P, 1), 'MW'], ['Ladezustand', zahl(b.soc), '%'], ['Im Speicher', zahl(b.E), 'MWh'],
    [b.p > 0 ? 'Bis 5 %' : b.p < 0 ? 'Bis 95 %' : 'Restzeit', b.rest == null ? '–' : b.rest >= 1 ? zahl(b.rest, 1) : zahl(b.rest * 60), b.rest == null ? '' : b.rest >= 1 ? 'h' : 'min'],
    ['Zellspannung', zahl(b.Ucell, 3), 'V'], ['Strom je Zelle', zahl(Math.abs(b.Irack)), 'A'], ['Reicht für', zahl(Math.round(Math.max(0, b.P) / PMAX * 170) * 1000), 'Haushalte']], st: b.st + ' · Zeitraffer: 1 s = 1 min' }),
};
