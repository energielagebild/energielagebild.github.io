/* Texte und Pulsablauf zum Fusionsreaktor ITER (Cadarache). Gezeigt wird der geplante fertige Zustand, Baustand Dezember 2026 */
const zahl = (x, d = 0) => x.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
export const ITER_QUELLEN = {
  iterfaq: ['ITER, Häufige Fragen', 'https://www.iter.org/faq'],
  iterzahl: ['ITER, Fakten und Zahlen', 'https://www.iter.org/node/18506'],
  iterbau: ['ITER, Montage des Tokamaks', 'https://www.iter.org/project/tokamak-assembly'],
  iterplan: ['ITER, neuer Zeitplan (Juli 2024)', 'https://www.iter.org/sites/default/files/media/2024-07/baseline_press_conference_summary_july-2024_b.pdf'],
  iterfec: ['ITER bei der Fusionskonferenz der IAEA 2025', 'https://conferences.iaea.org/event/392'],
  iterfp: ['ITER-Forschungsplan zum neuen Zeitplan', 'https://research.chalmers.se/publication/547031'],
  iterm: ['ITER, Magnete', 'https://www.iter.org/machine/magnets'],
  iterv: ['ITER, Vakuumgefäß', 'https://www.iter.org/machine/vacuum-vessel'],
  iterb: ['ITER, Blanket', 'https://www.iter.org/machine/blanket'],
  iterd: ['ITER, Divertor', 'https://www.iter.org/machine/divertor'],
  iterk: ['ITER, Kryostat', 'https://www.iter.org/machine/cryostat'],
  iterh: ['ITER, Heizung von außen', 'https://www.iter.org/machine/supporting-systems/external-heating-systems'],
  iterw: ['ITER, Kühlwasser', 'https://www.iter.org/machine/supporting-systems/cooling-water'],
  iterkt: ['ITER, Kühltürme', 'https://www.iter.org/construction/CoolingTowerArea'],
  iterhe: ['ITER, Kälteanlage', 'https://www.iter.org/machine/supporting-systems/cryogenics'],
  iterst: ['ITER, Stromversorgung', 'https://www.iter.org/machine/supporting-systems/power-supply'],
  iterdi: ['ITER, Messtechnik', 'https://www.iter.org/machine/supporting-systems/diagnostics'],
  iterbr: ['ITER, Brennstoffzufuhr', 'https://www.iter.org/machine/supporting-systems/fuelling'],
  itervak: ['ITER, Vakuumsystem', 'https://www.iter.org/machine/supporting-systems/vacuum-system'],
  itertr: ['ITER, Erbrüten von Tritium', 'https://www.iter.org/machine/supporting-systems/tritium-breeding'],
  itergeb: ['ITER, Tokamak-Komplex', 'https://www.iter.org/project/projects-underway/tokamak-complex'],
  iterhalle: ['ITER, Montagehalle', 'https://www.iter.org/construction/tkmassemblyhall'],
  iterlager: ['ITER, Erdbebenlager', 'https://www.iter.org/node/16296'],
  iterspule: ['Lage der ITER-Spulen (arXiv 2507.18324)', 'https://arxiv.org/pdf/2507.18324'],
  iterpuls: ['Simulation eines ITER-Pulses (arXiv 1310.8437)', 'https://arxiv.org/pdf/1310.8437'],
  itersieben: ['Nuclear Engineering International, siebtes Sektormodul', 'https://www.neimagazine.com/news/iter-installs-seventh-tokamak-module/'],
};

/* Ablauf eines geplanten Pulses, vereinfacht. Stromverlauf und Heizleistungen nach arXiv 1310.8437, im Brennen auf das ITER-Ziel (50 MW hinein, 500 MW heraus) gesetzt.
   Temperatur und Fusionsleistung beim Hoch- und Herunterfahren sind angenommen */
const linie = (l) => (t) => { for (let i = 1; i < l.length; i++) if (t <= l[i][0]) { const [a, x] = l[i - 1], [b, y] = l[i]; return x + (y - x) * Math.max(0, t - a) / (b - a || 1); } return l[l.length - 1][1]; };
const STROM = linie([[0, 0], [1.3, 0.5], [20, 5.4], [80, 15], [530, 15], [630, 7.5], [650, 6], [700, 2.2], [723, 0.5], [728, 0], [750, 0]]);
const NBI = linie([[0, 0], [79, 0], [81, 33], [630, 33], [632, 0], [750, 0]]), ECRH = linie([[0, 0], [19, 0], [21, 20], [115, 20], [120, 17], [530, 17], [535, 20], [648, 20], [652, 10], [698, 10], [702, 0], [750, 0]]), ICRH = linie([[0, 0], [79, 0], [81, 20], [113, 20], [120, 0], [750, 0]]);
const FUSION = linie([[0, 0], [70, 0], [85, 40], [120, 500], [530, 500], [560, 330], [600, 110], [632, 15], [645, 0], [750, 0]]);
const TEMP = linie([[0, 0], [1.3, 1], [20, 25], [80, 60], [120, 150], [530, 150], [600, 90], [645, 45], [700, 15], [728, 0], [750, 0]]);
export function puls(t) {
  const I = STROM(t), nbi = NBI(t), ecrh = ECRH(t), icrh = ICRH(t), heiz = nbi + ecrh + icrh, fus = FUSION(t);
  const st = t < 1 ? 'Vor dem Puls: Die Magnete stehen unter Strom, im Gefäß ist nur etwas Gas.' : t < 80 ? 'Der Zentralsolenoid treibt den Strom im Plasma hoch.' : t < 120 ? 'Alle Heizungen laufen, die Fusion kommt in Gang.' : t <= 530 ? 'Das Plasma brennt: Die Fusion heizt doppelt so stark wie die Heizung von außen.' : t < 728 ? 'Strom und Temperatur werden kontrolliert heruntergefahren.' : 'Der Puls ist vorbei. Der Zentralsolenoid wird für den nächsten geladen.';
  return { t, I, T: TEMP(t), nbi, ecrh, icrh, heiz, fus, alpha: fus * 3.5 / 17.6, neu: fus * 14.1 / 17.6, waerme: fus + heiz, st };
}

export const ITER = {
  id: 'iter',
  firmen: [['Bauherr und Betreiber', 'ITER Organization']],
  name: 'Fusionsreaktor',
  modell: 'ITER, Südfrankreich · Forschungsanlage im Bau',
  kurz: 'ITER soll zeigen, dass verschmelzende Atomkerne mehr Wärme liefern, als man hineinsteckt. Strom erzeugt die Anlage nicht. Das Modell zeigt sie so, wie sie fertig geplant ist. Klick auf ein Bauteil oder einen Punkt.',
  kpi: [['500', 'MW', 'Fusionswärme (Ziel)'], ['150', 'Mio. °C', 'Temperatur im Plasma'], ['15', 'MA', 'Strom im Plasma'], ['0', 'MW', 'Strom ins Netz']],
  fakten: [
    ['Standort', 'Cadarache bei Aix-en-Provence'],
    ['Beteiligt', 'Europa, China, Indien, Japan, Südkorea, Russland, USA'],
    ['Ziel', '10-mal so viel Fusionswärme wie Heizleistung im Plasma, über 300 bis 500 s'],
    ['Baustand Dezember 2026', '7 von 9 Sektormodulen stehen in der Grube'],
    ['Forschungsbetrieb', 'ab 2034 geplant'],
    ['Deuterium und Tritium', 'ab 2039 geplant'],
    ['Volles Ziel erreicht', 'nach heutigem Plan etwa 2044'],
    ['Turbine und Generator', 'gibt es bei ITER nicht'],
    ['Formen im Modell', 'nach Hauptmaßen, Kontur von Gefäß und Spulen angenähert'],
    ['Lage der Nebenanlagen, Rohrwege', 'angenommen'],
  ],
  src: ['iterfaq', 'iterzahl', 'iterbau', 'iterplan', 'iterfec', 'iterpuls'],
  order: ['plasma', 'reaktion', 'blanket', 'divertor', 'gefaess', 'tf', 'pf', 'cs', 'kryostat', 'nbi', 'wellen', 'brennstoff', 'kuehlung', 'kaelte', 'strom', 'diagnostik', 'gebaeude'],
  inner: ['plasma', 'blanket', 'divertor', 'gefaess', 'tf', 'pf', 'cs', 'kryostat', 'nbi', 'wellen', 'brennstoff', 'kuehlung', 'diagnostik', 'gebaeude', 'strom', 'kaelte'],
  teile: {
    plasma: {
      t: 'Plasma', k: 'Ein Ring aus Wasserstoffgas, zehnmal so heiß wie der Kern der Sonne.',
      p: [
        'Bei so hohen Temperaturen lösen sich die Elektronen von den Atomkernen. Das Gas heißt dann Plasma und leitet Strom. Deshalb lässt es sich mit Magnetfeldern festhalten, ohne dass es die Wand berührt.',
        'Kein Werkstoff hielte 150 Millionen Grad aus. Das Plasma ist aber hauchdünn: Weniger als ein Gramm Brennstoff verteilt sich auf rund 840 Kubikmeter. Kommt es an die Wand, kühlt es sofort aus und die Fusion endet.',
        'Die Teilchen laufen in Schraubenlinien am Magnetfeld entlang, im Modell als helle Streifen gezeichnet. Die Farben auf der Schnittfläche zeigen die Temperatur: außen kühler, in der Mitte am heißesten. In echt leuchtet fast nur der kühle Rand, der heiße Kern ist für das Auge durchsichtig.',
      ],
      z: [['Großer Radius', '6,2 m'], ['Kleiner Radius', '2,0 m'], ['Volumen', 'ca. 840 m³'], ['Strom im Plasma', '15 MA'], ['Magnetfeld in der Plasmamitte', '5,3 T'], ['Geplante Brenndauer', '300 bis 500 s'], ['Brennstoff im Gefäß', 'unter 1 g']],
      q: ['iterzahl', 'iterfaq'],
    },
    reaktion: {
      t: 'Die Fusionsreaktion', k: 'Zwei Kerne Wasserstoff werden zu Helium, übrig bleibt ein schnelles Neutron.',
      p: [
        'Deuterium und Tritium sind schwere Formen von Wasserstoff. Beide Kerne sind positiv geladen und stoßen sich ab. Nur wenn sie schnell genug sind, also bei sehr hoher Temperatur, kommen sie sich so nahe, dass sie verschmelzen.',
        'Der Heliumkern ist geladen und bleibt am Magnetfeld hängen. Er gibt seine Energie an das Plasma ab und hält es heiß. Das Neutron ist nicht geladen. Es fliegt geradeaus durch das Magnetfeld in die Wand und trägt vier Fünftel der Energie hinaus.',
        'Im Modell siehst du, warum das so aufgeteilt ist: Beide fliegen in entgegengesetzte Richtungen auseinander, und das viermal leichtere Neutron ist viermal so schnell. Kerne und Abstände sind nicht maßstäblich.',
      ],
      z: [['Reaktion', 'D + T → He + n'], ['Energie je Reaktion', '17,6 MeV'], ['Heliumkern', '3,5 MeV, heizt das Plasma'], ['Neutron', '14,1 MeV, heizt die Wand'], ['Bei 500 MW', 'ca. 100 MW im Helium, 400 MW in Neutronen (berechnet)']],
      q: ['iterfaq', 'iterzahl'],
    },
    blanket: {
      t: 'Blanket und erste Wand', k: '440 Blöcke fangen die Neutronen auf und schützen alles dahinter.',
      p: [
        'Das Blanket kleidet das Gefäß innen aus. In den Stahlblöcken werden die Neutronen abgebremst, ihre Bewegungsenergie wird zu Wärme. Kühlwasser trägt sie fort. In einem späteren Kraftwerk würde genau diese Wärme Dampf für eine Turbine erzeugen.',
        'Vorn sitzt die erste Wand. Sie wird bei ITER aus Wolfram gebaut, dem Metall mit dem höchsten Schmelzpunkt. Bis 2023 war Beryllium vorgesehen, deshalb zeigen viele ältere Bilder und Texte noch den alten Stand.',
        'Tritium kommt in der Natur kaum vor. Ein Kraftwerk müsste es in seinem Blanket selbst aus Lithium herstellen. ITER tut das nicht, probiert es aber an zwei Stutzen mit Testmodulen aus.',
      ],
      z: [['Module', '440'], ['Größe', 'ca. 1 × 1,5 m, bis 4,6 t'], ['Fläche', 'ca. 600 m²'], ['Kühlwasser', '4 MPa, 70 °C'], ['Ausgelegt für', 'bis 736 MW Wärme'], ['Erste Wand', 'Wolfram, zum Start vorläufig und ohne Wasserkühlung'], ['Kontur im Modell', 'angenähert']],
      q: ['iterb', 'itertr', 'iterplan'],
    },
    divertor: {
      t: 'Divertor', k: 'Der Aschekasten am Boden: Hier verlässt das Helium die Maschine.',
      p: [
        'Das Magnetfeld ist unten so geformt, dass sich die äußersten Feldlinien kreuzen. Teilchen, die das Plasma verlassen, werden dadurch auf den Divertor gelenkt statt irgendwo auf die Wand.',
        'Die schrägen Prallbleche aus Wolfram sind die am stärksten belasteten Flächen der Anlage. Darunter saugen Pumpen das Helium und unverbrannten Brennstoff ab.',
        'Der Divertor besteht aus 54 einzelnen Kassetten. Ferngesteuerte Geräte können sie durch die unteren Stutzen tauschen, denn Menschen dürfen nach dem Betrieb mit Tritium nicht mehr ins Gefäß.',
      ],
      z: [['Kassetten', '54, je ca. 10 t'], ['Dauerlast', '10 MW/m²'], ['Kurzzeitig', '20 MW/m²'], ['Werkstoff vorn', 'Wolfram'], ['Aufbau', 'inneres und äußeres Prallblech, Dom in der Mitte']],
      q: ['iterd'],
    },
    gefaess: {
      t: 'Vakuumgefäß', k: 'Die doppelwandige Stahlkammer, in der das Plasma schwebt.',
      p: [
        'Vor jedem Puls wird die Kammer fast luftleer gepumpt, erst dann kommt etwas Brennstoff hinein. Sie ist zugleich die erste Barriere, die Tritium einschließt.',
        'Zwischen den beiden Wänden strömt Wasser, dort sitzen auch Blöcke, die Neutronen abschirmen. Im Schnitt ist diese Füllung blau-grau gezeichnet.',
        '44 Stutzen führen durch Spulen und Beton nach außen. Oben, in der Mitte und unten sitzen darin Heizung, Messgeräte, Pumpen und Wartungszugänge.',
        'Das Gefäß wird aus neun Sektoren zu je 40 Grad zusammengesetzt. Jeder kommt mit Wärmeschild und zwei Spulen als Paket in die Grube. Sieben stehen dort, die letzten beiden sollen 2027 folgen.',
      ],
      z: [['Durchmesser außen', '19,4 m'], ['Höhe', '11,4 m'], ['Gewicht', '5.200 t, mit Einbauten 8.500 t'], ['Raum innen', '1.400 m³'], ['Stutzen', '18 oben, 17 in der Mitte, 9 unten'], ['Sektormodule in der Grube', '7 von 9 (Dezember 2026)']],
      q: ['iterv', 'iterbau', 'itersieben'],
    },
    tf: {
      t: 'Toroidalfeldspulen', k: '18 Magnete in D-Form erzeugen das stärkste Feld rund um den Ring.',
      p: [
        'Die Spulen stehen wie Apfelspalten um die Achse. Ihr Feld läuft im Kreis durch das Plasma und hält die Teilchen auf Schraubenbahnen.',
        'Der Leiter besteht aus Niob-Zinn und wird auf etwa 4 Kelvin gekühlt, also minus 269 Grad. Dann hat er keinen elektrischen Widerstand mehr. Mit Kupfer würde das Feld ein Vielfaches an Strom verbrauchen.',
        'Eine Spule ist im Modell mittig aufgeschnitten. Darin siehst du die Lagen des Leiters im dicken Stahlgehäuse. An diesen Gehäusen sind auch der Zentralsolenoid und die Poloidalfeldspulen befestigt.',
      ],
      z: [['Anzahl', '18'], ['Größe', '17 × 9 m'], ['Gewicht', 'je 310 bis 330 t'], ['Höchstes Feld am Leiter', '11,8 T'], ['Leiter', 'Niob-Zinn, ca. 4 K'], ['Gespeicherte Energie aller Magnete', '51 GJ'], ['D-Form im Modell', 'angenähert']],
      q: ['iterm', 'iterspule'],
    },
    pf: {
      t: 'Poloidalfeldspulen', k: 'Sechs waagrechte Ringe geben dem Plasma Form und Halt.',
      p: [
        'Die Ringe liegen außen um die D-Spulen. Zusammen drücken und ziehen sie das Plasma in seine ovale Form und halten es von der Wand weg. Weil es sich ständig bewegen will, wird ihr Strom laufend nachgeregelt.',
        'Die größten Ringe haben rund 24 Meter Durchmesser und passen auf keine Straße. Vier von ihnen wurden deshalb direkt auf dem Gelände gewickelt.',
        'Die schmalen Kupferrahmen im Modell stehen für die 18 Korrekturspulen, gezeigt sind nur die seitlichen. Auch sie sind in echt supraleitend. Sie gleichen kleine Baufehler im Magnetfeld aus.',
      ],
      z: [['Anzahl', '6'], ['Durchmesser', 'ca. 8 bis 24 m'], ['Gewicht', 'bis 400 t'], ['Leiter', 'Niob-Titan'], ['Höchstes Feld', '6 T'], ['Lage', 'nach veröffentlichten Koordinaten']],
      q: ['iterm', 'iterspule'],
    },
    cs: {
      t: 'Zentralsolenoid', k: 'Der stärkste Magnet der Anlage treibt den Strom im Plasma an.',
      p: [
        'Der Solenoid arbeitet wie die erste Wicklung eines Transformators, das Plasma ist die zweite. Ändert sich der Strom im Solenoid, entsteht im Plasma eine Spannung, und es fließen bis zu 15 Millionen Ampere.',
        'Ein Transformator braucht dafür ständige Änderung. Ist der Solenoid am Anschlag, endet der Puls. Deshalb läuft ein Tokamak in Pulsen und nicht von allein dauernd.',
        'Sechs Module sind übereinander gestapelt. Seit Juni 2026 ist der Stapel fertig, eingebaut wird er später.',
      ],
      z: [['Module', '6'], ['Höhe', '13 m, mit Tragwerk 18 m'], ['Durchmesser', 'ca. 4 m'], ['Gewicht', 'ca. 1.000 t'], ['Höchstes Feld', '13 T'], ['Leiter', 'Niob-Zinn']],
      q: ['iterm', 'iterbau'],
    },
    kryostat: {
      t: 'Kryostat und Wärmeschild', k: 'Eine riesige Thermoskanne um die ganze Maschine.',
      p: [
        'Im Inneren liegen 150 Millionen Grad heißes Plasma und fast absolut kalte Magnete nur wenige Meter auseinander. Damit die Magnete kalt bleiben, steht alles in einem luftleeren Behälter aus Edelstahl. Ohne Luft kann kaum Wärme wandern.',
        'Gegen Wärmestrahlung helfen silbern beschichtete Bleche, die Wärmeschilde. Kaltes Helium hält sie bei rund 80 Kelvin. Sie liegen zwischen Gefäß und Spulen und an der Innenseite des Kryostaten.',
        'Der Boden des Kryostaten trägt das Gewicht der Maschine und leitet es in den Beton. Er ist mit 1.250 Tonnen das schwerste Einzelteil.',
      ],
      z: [['Durchmesser und Höhe', 'je knapp 30 m'], ['Gewicht', '3.850 t'], ['Raum innen', '16.000 m³'], ['Wärmeschild', 'ca. 80 K'], ['Kryostat geschlossen', '2033 geplant']],
      q: ['iterk', 'iterplan'],
    },
    nbi: {
      t: 'Neutralstrahlheizung', k: 'Schießt schnelle Atome ins Plasma, wie heißes Wasser in eine Badewanne.',
      p: [
        'In der Quelle ganz hinten entstehen geladene Deuteriumteilchen. Eine Spannung von einer Million Volt beschleunigt sie. Geladene Teilchen kämen aber nicht durch das Magnetfeld.',
        'Deshalb durchqueren sie den Neutralisator, eine Kammer mit Gas, und verlieren dort ihre Ladung. Was geladen bleibt, wird dahinter aussortiert. Im Modell wechselt die Farbe des Strahls von Orange zu Blau, sobald er neutral ist.',
        'Der Strahl trifft das Plasma schräg in Richtung des Plasmastroms und treibt ihn mit an. ITER beginnt ohne diese Anlagen. Sie kommen erst für den Betrieb mit Tritium dazu.',
      ],
      z: [['Injektoren', '2, Platz für einen dritten'], ['Leistung', 'je 16,5 MW'], ['Spannung', '1 Mio. V'], ['Strahlgefäß', '10,3 × 4,6 × 3,8 m'], ['Quelle', '4,9 × 5 × 5,3 m'], ['Einsatz', 'ab dem Betrieb mit Deuterium und Tritium (2039 geplant)'], ['Im Modell', 'vereinfacht und seitlich offen gezeichnet']],
      q: ['iterh', 'iterfp'],
    },
    wellen: {
      t: 'Mikrowellen und Radiowellen', k: 'Heizen das Plasma ähnlich wie eine Mikrowelle das Essen.',
      p: [
        '48 Gyrotrons, sehr starke Senderöhren, erzeugen Mikrowellen mit 170 Gigahertz. Diese Frequenz passt genau zum Kreisen der Elektronen im Magnetfeld. Durch dünne Rohre aus Metall laufen die Wellen an der Montagehalle vorbei bis zu den Stutzen.',
        'Bewegliche Spiegel lenken die Strahlen dann auf einzelne Stellen im Plasma. So lassen sich Störungen gezielt beruhigen.',
        'Eine zweite Anlage arbeitet mit Radiowellen von 40 bis 55 Megahertz. Sie heizt vor allem die Atomkerne.',
      ],
      z: [['Mikrowellen zum Start', '40 MW aus 48 Gyrotrons'], ['Später', '60 bis 67 MW'], ['Radiowellen', '10 MW, später bis 20 MW'], ['Frequenzen', '170 GHz und 40 bis 55 MHz'], ['Antennen', '4 oben, zunächst 1 in der Mitte'], ['Im Modell', 'drei obere Antennen, die vierte läge im Ausschnitt'], ['Weg der Hohlleiter', 'angenommen']],
      q: ['iterh', 'iterfp'],
    },
    brennstoff: {
      t: 'Brennstoffkreislauf', k: 'Nur ein kleiner Teil des Brennstoffs verschmilzt, der Rest kommt zurück.',
      p: [
        'Deuterium und Tritium kommen als Gas und als gefrorene Kügelchen ins Gefäß. Die Kügelchen fliegen tief ins Plasma, bevor sie verdampfen.',
        'Unten saugen Kryopumpen das Abgas ab: An ihren sehr kalten Flächen friert es fest, später wird es wieder aufgetaut. Das Tritiumgebäude trennt das Helium ab, sortiert die Wasserstoffsorten und schickt den Brennstoff zurück.',
        'Tritium ist schwach radioaktiv, seine Menge halbiert sich in gut zwölf Jahren. Darum arbeitet dieser Teil in mehreren dichten Hüllen mit eigener Luftreinigung.',
      ],
      z: [['Brennstoff', 'halb Deuterium, halb Tritium'], ['Pumpen am Gefäß', '6 Kryopumpen an den unteren Stutzen'], ['Pumpen am Kryostaten', '2, im Modell weggelassen'], ['Tritium', '12,3 Jahre Halbwertszeit'], ['Anordnung im Gebäude', 'angenommen']],
      q: ['iterbr', 'itervak'],
    },
    kuehlung: {
      t: 'Kühlwasser und Kühltürme', k: 'Weil es keine Turbine gibt, geht die ganze Wärme in die Luft.',
      p: [
        'Wasser nimmt die Wärme aus Blanket, Divertor und Gefäß auf. Dieser erste Kreislauf bleibt im Gebäude. Wärmetauscher übergeben die Wärme an einen zweiten Kreislauf, und der bringt sie zu den Kühltürmen.',
        'In den Türmen rieselt das Wasser herab, Ventilatoren ziehen Luft hindurch, ein kleiner Teil verdunstet. Große Becken puffern die Wärme zwischen den Pulsen.',
        'An dieser Stelle säße in einem Kraftwerk der Dampferzeuger mit Turbine und Generator. Für ITER lohnt sich das nicht: Das Wasser wird dafür nicht heiß genug, und die Anlage läuft nur minutenweise.',
      ],
      z: [['Wärme beim Brennen', 'über 1.100 MW für die ganze Anlage ausgelegt'], ['Kühlzellen', '10, zum Start 4'], ['Größe einer Zelle', '16 × 16 m, 20 m hoch'], ['Becken', '20.000 m³'], ['Primärkreis im Gebäude', 'im Norden, vereinfacht gezeichnet'], ['Lage der Türme im Modell', 'angenommen']],
      q: ['iterw', 'iterkt'],
    },
    kaelte: {
      t: 'Kälteanlage', k: 'Verflüssigt Helium für die Magnete.',
      p: [
        'Verdichter pressen Helium zusammen, dann wird es gekühlt und entspannt. In großen liegenden Kälteboxen sinkt die Temperatur Schritt für Schritt bis auf 4,5 Kelvin.',
        'Isolierte Leitungen bringen das kalte Helium auf einer Brücke ins Tokamakgebäude. Dort verteilen es Ventilkästen auf Magnete, Wärmeschilde und Kryopumpen. Zwei weitere Anlagen kühlen mit Stickstoff vor.',
      ],
      z: [['Heliumvorrat', 'ca. 25 t'], ['Kälteleistung', '75 kW bei 4,5 K, 1.300 kW bei 80 K'], ['Verflüssiger', '3'], ['Magnete', 'ca. 4 K, also minus 269 °C'], ['Leitungsweg', 'angenommen']],
      q: ['iterhe', 'iterm'],
    },
    strom: {
      t: 'Stromversorgung', k: 'ITER bezieht Strom, liefert aber keinen.',
      p: [
        'Die Anlage hängt am französischen 400-Kilovolt-Netz. Kühlung, Kälteanlage und Technik brauchen dauernd rund 110 Megawatt. Während eines Pulses steigt der Bedarf für etwa 30 Sekunden auf bis zu 620 Megawatt.',
        'Die Spulen brauchen Gleichstrom. Stromrichter in zwei langen Gebäuden wandeln den Drehstrom um. Schienen führen ihn zum Tokamakgebäude, dort beginnt der supraleitende Teil.',
        'Das berühmte Verhältnis von 10 zu 1 vergleicht nur die Fusionswärme mit der Heizleistung im Plasma. Der Strombedarf der ganzen Anlage steckt nicht darin.',
      ],
      z: [['Netzanschluss', '400 kV'], ['Dauerbedarf', 'ca. 110 MW'], ['Spitze', 'bis 620 MW, ca. 30 s'], ['Strom ins Netz', '0 MW'], ['Lage und Aufbau im Modell', 'angenommen, vereinfacht']],
      q: ['iterst', 'iterfaq'],
    },
    diagnostik: {
      t: 'Messgeräte und Notabschaltung', k: 'Rund 60 Messgeräte beobachten das Plasma.',
      p: [
        'Hineinfassen kann man nicht, also misst man von außen: Laser, Kameras, Magnetsonden und Neutronenzähler bestimmen Temperatur, Dichte und Lage. Ihre Signale laufen durch die Stutzen ins Diagnostikgebäude.',
        'Bricht das Plasma plötzlich zusammen, würde seine Energie auf wenige Stellen der Wand treffen. Dann schießen Injektoren zersplitterte Kügelchen aus gefrorenem Wasserstoff und Neon hinein. Sie verteilen die Energie als Licht auf die ganze Wand.',
        'Eine Kernschmelze wie in einem Atomkraftwerk ist nicht möglich. Bei jeder Störung kühlt das Plasma aus und die Fusion endet von selbst.',
      ],
      z: [['Messgeräte', '60, für 101 Messgrößen'], ['Injektoren der Notabschaltung', '27'], ['Verteilt auf', '3 mittlere und 3 obere Stutzen'], ['Im Modell', 'ein Injektor und einige Schränke als Beispiel']],
      q: ['iterdi', 'iterfaq', 'iterfec'],
    },
    gebaeude: {
      t: 'Gebäude', k: 'Der Tokamak steht in einer Betongrube auf 493 Säulen.',
      p: [
        'In der Mitte liegt das Tokamakgebäude, nördlich davon das Tritiumgebäude, südlich das Diagnostikgebäude. Alle drei stehen auf einer gemeinsamen Platte. Unter ihr sitzen Lager aus Gummi und Stahl, die Erdbeben abfangen.',
        'Um die Maschine zieht sich ein runder Betonschacht, der Bioschild. Er schirmt die Strahlung ab. Decke und Vorderseite sind im Modell geöffnet, ebenso ein Viertel der Maschine.',
        'In der Montagehalle dahinter werden die großen Teile vorbereitet. Zwei Krane heben sie gemeinsam über die Wand hinweg in die Grube. Die Fassade wechselt zwischen poliertem Edelstahl und grau lackiertem Blech.',
      ],
      z: [['Tokamak-Komplex', '120 × 80 m, 60 m über Gelände'], ['Säulen mit Erdbebenlagern', '493'], ['Bioschild', 'bis 3,2 m dick'], ['Montagehalle', '97 m lang, 60 m breit, 60 m hoch'], ['Krane', '2 × 750 t'], ['Höhe der Seitengebäude, Geschosse', 'angenommen']],
      q: ['itergeb', 'iterlager', 'iterhalle'],
    },
  },
};
ITER.ctl = {
  label: 'Zeit im geplanten Puls', min: 0, max: 750, step: 5, value: 300, out: (v) => zahl(v) + ' s',
  state: puls,
  curve: { x: [0, 750], y: [0, 560], xt: [0, 150, 300, 450, 600, 750], yt: [[500, '500 MW']], f: FUSION, mark: (b) => [b.t, b.fus], aria: 'Fusionsleistung in Megawatt über der Zeit in Sekunden, vereinfachter geplanter Verlauf' },
  read: (b) => ({ rows: [
    ['Plasmastrom', zahl(b.I, 1), 'MA'], ['Temperatur im Kern', b.T < 1 ? '–' : zahl(b.T), 'Mio. °C'], ['Heizung von außen', zahl(b.heiz), 'MW'], ['Fusionswärme', zahl(b.fus), 'MW'],
    ['Davon Helium', zahl(b.alpha), 'MW'], ['Davon Neutronen', zahl(b.neu), 'MW'], ['Fusion je Heizleistung', b.fus > 1 && b.heiz > 1 ? zahl(b.fus / b.heiz, 1) : '–', '-fach'], ['Strom ins Netz', '0', 'MW']], st: b.st + ' Geplanter Ablauf, vereinfacht.' }),
};
