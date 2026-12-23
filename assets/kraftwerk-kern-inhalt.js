/* Texte und Betriebsmodell zum Atomkraftwerk Isar 2 (Druckwasserreaktor, Baulinie Konvoi). Gezeigt wird der Leistungsbetrieb, wie er bis April 2023 lief */
const zahl = (x, d = 0) => x.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const PEL = 'https://www.preussenelektra.de/content/dam/revu-global/preussenelektra/documents/UnsereKraftwerke/Isar_1_und_2/';
export const KERN_QUELLEN = {
  isb: ['Sicherheitsbericht Isar 2 (2021)', 'https://www.stmuv.bayern.de/themen/reaktorsicherheit/stilllegung_abbau/doc/kki2%20sicherheitsbericht%20sag%20august%202021.pdf'],
  ibr: ['PreussenElektra, Standortbroschüre Isar', PEL + 'Standortbroschuere_KKI_2019_web.pdf'],
  ist: ['EU-Stresstest Isar 2', PEL + 'unsere_kraftwerkeisarkki2abschlussbericht.pdf'],
  igrs: ['GRS, Deutsche Risikostudie Kernkraftwerke Phase B', 'https://www.grs.de/sites/default/files/publications/Dt._Risikostudie_Kernkraftwerke_Phase_B.pdf'],
  ikit: ['KIT, Lastfolge von Kernkraftwerken', 'https://publikationen.bibliothek.kit.edu/1000102277/121070976'],
  inz: ['KIT, Nachzerfallswärme', 'https://www.kit.edu/downloads/Japan-Hintergrundinfo_Nr008_Nachzerfallswaerme_00_RvB.pdf'],
  ipel: ['PreussenElektra, Kernkraftwerk Isar', 'https://www.preussenelektra.de/de/das-sind-wir/unsere-kraftwerke/kraftwerkisar.html'],
};

/* Betrieb über der Last. Volllastwerte aus Broschüre und Stresstest. Vereinfacht und gerechnet: Wärmebedarf linear (7 % Leerlaufanteil),
   mittlere Wassertemperatur im Reaktor konstant, Spreizung proportional zur Wärmeleistung, Mindestlast 50 % (Annahme der KIT-Studie) */
const PT = 3950, PB = 1485, PN = 1410, TM = (293.7 + 327.8) / 2, DT = 327.8 - 293.7;
const J_JE_KG = 6.022e26 / 235 * 200 * 1.602e-13; // Energie aus 1 kg gespaltenem Uran-235: 200 MeV je Kern
export function kernBetrieb(l) {
  const x = l / 100, on = l >= 50, th = on ? PT * (0.07 + 0.93 * x) : 0, br = on ? PB * x : 0, net = on ? PN * x : 0;
  return { l, on, x: on ? x : 0, th, br, net, eta: on ? net / th * 100 : 0, heiss: TM + DT / 2 * th / PT, kalt: TM - DT / 2 * th / PT, dampf: on ? 2200 * th / PT : 0, uran: th * 1e6 * 86400 / J_JE_KG,
    st: !on ? (l > 0 ? 'Unter 50 % rechnet das Modell mit Stillstand. ' : '') + 'Reaktor abgeschaltet: Alle Steuerstäbe sind eingefahren. Der Kern liefert trotzdem noch Wärme, nach einer Stunde rund 55 MW, nach einem Tag rund 28 MW. Deshalb muss die Kühlung weiterlaufen.'
      : l > 97 ? 'Volllast: Die Steuerstäbe sind fast ganz herausgezogen.' : 'Teillast: Einige Steuerstäbe tauchen etwas tiefer in den Kern ein und bremsen die Kettenreaktion.' };
}

export const KERN = {
  id: 'kern',
  firmen: [['Betreiber', 'PreussenElektra'], ['Errichter', 'Kraftwerk Union (KWU)']],
  name: 'Atomkraftwerk',
  modell: 'Isar 2 bei Landshut · Druckwasserreaktor, 2023 abgeschaltet',
  kurz: 'Im Reaktor spalten sich Urankerne und erhitzen Wasser. Dieses Wasser macht in vier Dampferzeugern Dampf für eine Turbine. Das Modell zeigt die Anlage im Betrieb, wie sie bis April 2023 lief. Klick auf ein Bauteil oder einen Punkt.',
  kpi: [['1.410', 'MW', 'elektrisch, netto'], ['3.950', 'MW', 'Wärme aus dem Reaktor'], ['157', 'bar', 'Druck im Reaktor'], ['193', '', 'Brennelemente']],
  fakten: [
    ['Standort', 'Essenbach bei Landshut, an der Isar'],
    ['Bauart', 'Druckwasserreaktor der Baulinie Konvoi'],
    ['Leistungsbetrieb', '9. April 1988 bis 15. April 2023'],
    ['Wirkungsgrad', '35,7 % (netto, gerechnet)'],
    ['Heute', 'im Abbau seit 2024'],
    ['Wasserkreisläufe', '3, voneinander getrennt'],
    ['Druckhalter, Rohrdurchmesser, Rohrwege', 'angenommen'],
    ['Höhe von Kuppel und Maschinenhaus', 'geschätzt'],
    ['Lage der Gebäude', 'nach dem Lageplan, vereinfacht'],
  ],
  src: ['isb', 'ibr', 'ist', 'igrs', 'ikit'],
  order: ['spaltung', 'brennstoff', 'staebe', 'rdb', 'pumpen', 'druckhalter', 'dampferzeuger', 'becken', 'huelle', 'sicherheit', 'dampf', 'turbine', 'wazu', 'kondensator', 'speisewasser', 'generator', 'trafo', 'kuehlturm', 'warte', 'hilfsanlage', 'maschinenhaus'],
  inner: ['maschinenhaus', 'kuehlturm', 'brennstoff', 'staebe', 'rdb', 'pumpen', 'druckhalter', 'dampferzeuger', 'becken', 'huelle', 'sicherheit', 'dampf', 'turbine', 'wazu', 'kondensator', 'speisewasser', 'generator', 'warte'],
  teile: {
    spaltung: {
      t: 'Die Kernspaltung', k: 'Ein Neutron spaltet einen Urankern. Dabei werden Wärme und neue Neutronen frei.',
      p: [
        'Trifft ein langsames Neutron auf einen Kern von Uran-235, zerfällt dieser in zwei mittelgroße Bruchstücke. Sie fliegen auseinander und werden im Brennstoff abgebremst. Aus dieser Bewegung entsteht der größte Teil der Wärme.',
        'Dazu kommen zwei bis drei neue Neutronen. Sie sind zunächst sehr schnell. Das Wasser zwischen den Brennstäben bremst sie ab, erst dann spalten sie gut weitere Kerne. Im gleichmäßigen Betrieb löst im Mittel genau eines davon die nächste Spaltung aus.',
        'Fehlt das Wasser oder wird es zu heiß, bremst es schlechter. Dann lässt die Kettenreaktion von selbst nach. Die Bruchstücke sind radioaktiv und geben auch nach dem Abschalten noch Wärme ab.',
      ],
      z: [['Reaktion im Bild', 'U-235 + n → Kr-92 + Ba-141 + 3 n'], ['Energie je Spaltung', 'rund 200 MeV'], ['Bei Volllast gespalten', 'gut 4 kg am Tag (gerechnet)'], ['Wärme eine Stunde nach dem Abschalten', 'rund 1,4 %'], ['Darstellung', 'nicht maßstäblich, viele andere Bruchstücke möglich']],
      q: ['isb', 'inz'],
    },
    brennstoff: {
      t: 'Reaktorkern', k: '193 Brennelemente stehen dicht an dicht im Wasser.',
      p: [
        'Jedes Brennelement ist ein Bündel aus 300 dünnen Rohren. Darin stecken Tabletten aus Urandioxid. Zusammen bilden die Brennelemente einen Zylinder von gut dreieinhalb Metern Durchmesser.',
        'Das Wasser strömt von unten nach oben durch die Zwischenräume und wird dabei um 34 Grad wärmer. Es kocht nicht, weil es unter 157 bar Druck steht.',
        'Einmal im Jahr wurde der Reaktor geöffnet und ein Teil der Brennelemente gegen frische getauscht. Das blaue Leuchten im Modell steht für die Tscherenkow-Strahlung, die man in echt nur im offenen Becken sieht.',
      ],
      z: [['Brennelemente', '193'], ['Brennstäbe je Element', '300'], ['Länge eines Elements', '4,83 m, davon 3,90 m mit Brennstoff'], ['Gewicht', '826 kg'], ['Durchmesser des Kerns', '3,6 m'], ['Wassertemperatur', '294 °C unten, 328 °C oben']],
      q: ['ibr', 'ist'],
    },
    staebe: {
      t: 'Steuerstäbe', k: 'Sie fangen Neutronen weg und regeln so die Leistung.',
      p: [
        'In 61 Brennelemente tauchen von oben Bündel aus 24 Stäben ein. Sie enthalten Silber, Indium und Cadmium. Diese Metalle schlucken Neutronen und bremsen die Kettenreaktion.',
        'Die Antriebe sitzen auf dem Deckel und halten die Stäbe mit Magneten. Fällt der Strom aus, fallen die Stäbe durch ihr Gewicht in den Kern und schalten den Reaktor ab.',
        'Bewege den Regler: Bei weniger Last tauchen einige Bündel tiefer ein, bei Stillstand alle. Zusätzlich lässt sich die Leistung über Bor im Wasser einstellen, das ebenfalls Neutronen fängt.',
      ],
      z: [['Steuerelemente', '61'], ['Stäbe je Element', '24'], ['Länge des wirksamen Teils', '3,72 m'], ['Material', 'Silber, Indium, Cadmium'], ['Eintauchtiefe bei Teillast', 'vereinfacht dargestellt'], ['Verteilung auf die Brennelemente', 'angenommen']],
      q: ['isb', 'igrs'],
    },
    rdb: {
      t: 'Reaktordruckbehälter', k: 'Ein Stahlgefäß mit 25 Zentimetern Wandstärke umschließt den Kern.',
      p: [
        'Das kalte Wasser tritt oben durch vier Stutzen ein. Es strömt außen am Kernbehälter nach unten, wendet am Boden und steigt durch den Kern wieder auf. Durch vier weitere Stutzen fließt es heiß hinaus.',
        'Alle acht Stutzen liegen oberhalb des Kerns. So bleibt er auch dann von Wasser bedeckt, wenn eine Leitung undicht wird. Der Deckel ist verschraubt und wird nur zum Wechsel der Brennelemente abgenommen.',
        'Rings um den Behälter steht ein dicker Betonmantel, der die Strahlung abschirmt. Behälter und Beton sind im Modell vorn aufgeschnitten.',
      ],
      z: [['Höhe', '12,0 m'], ['Durchmesser innen', '5,0 m'], ['Wandstärke', '250 mm'], ['Gewicht', 'ca. 507 t'], ['Betriebsdruck', '157 bar'], ['Stutzen', '4 für heißes, 4 für kaltes Wasser']],
      q: ['ibr', 'isb', 'ist'],
    },
    pumpen: {
      t: 'Hauptkühlmittelpumpen und Leitungen', k: 'Vier Pumpen drücken fast 20 Tonnen Wasser pro Sekunde durch den Reaktor.',
      p: [
        'Der erste Kreislauf besteht aus vier gleichen Strängen. In jedem fließt das Wasser vom Reaktor zum Dampferzeuger, von dort zur Pumpe und wieder zurück. Heißes Wasser ist orange gezeichnet, abgekühltes blau.',
        'Die Pumpe sitzt immer im kälteren Teil. Ihr Motor steht oben auf, ein Schwungrad lässt sie bei Stromausfall langsam auslaufen. So bleibt Zeit, bis das Wasser von allein umläuft.',
        'Der Kreislauf ist in sich geschlossen. Sein leicht radioaktives Wasser kommt nie mit der Turbine in Berührung.',
      ],
      z: [['Stränge', '4'], ['Durchsatz gesamt', '19.787 kg/s'], ['Temperatur heiß und kalt', '327,8 und 293,7 °C'], ['Gewicht einer Pumpe', 'ca. 60 t ohne Motor'], ['Rohrdurchmesser, Rohrwege', 'angenommen']],
      q: ['ist', 'isb'],
    },
    druckhalter: {
      t: 'Druckhalter', k: 'Er hält den Druck so hoch, dass das Wasser im Reaktor nicht kocht.',
      p: [
        'Der stehende Behälter hängt an einem der vier heißen Stränge. Unten steht Wasser, oben ein Dampfpolster. Es ist die einzige Stelle im ersten Kreislauf, an der es Dampf gibt.',
        'Sinkt der Druck, verdampfen Heizstäbe im Boden etwas Wasser. Steigt er zu stark, sprüht von oben kälteres Wasser ein und lässt Dampf kondensieren.',
        'Wird der Druck trotzdem zu hoch, öffnen Ventile zum Abblasebehälter daneben.',
      ],
      z: [['Anzahl', '1 für alle vier Stränge'], ['Gewicht', 'ca. 134 t'], ['Druck', '157 bar'], ['Heizung', 'elektrische Stäbe im Boden'], ['Maße im Modell', 'angenommen']],
      q: ['isb', 'ist'],
    },
    dampferzeuger: {
      t: 'Dampferzeuger', k: 'Hier gibt das Reaktorwasser seine Wärme ab, ohne sich mit dem Dampf zu mischen.',
      p: [
        'Das heiße Wasser strömt unten hinein und durch Tausende dünne, U-förmige Rohre hinauf und wieder hinunter. Außen um die Rohre steht Speisewasser bei niedrigerem Druck. Es beginnt zu kochen.',
        'Im breiteren oberen Teil trennen Abscheider die Tropfen vom Dampf. Hinaus geht Sattdampf mit rund 280 Grad.',
        'Die Rohrwände trennen den radioaktiven vom sauberen Kreislauf. Der vordere rechte Dampferzeuger ist im Modell aufgeschnitten, gezeigt sind nur einige der Rohre.',
      ],
      z: [['Anzahl', '4'], ['Höhe', '21,5 m'], ['Gewicht', 'ca. 440 t'], ['Heizfläche', 'ca. 5.400 m² je Stück'], ['Dampf', 'ca. 64 bar, 280 °C'], ['Dampf gesamt', 'ca. 2.200 kg/s']],
      q: ['ibr', 'isb', 'ist'],
    },
    becken: {
      t: 'Brennelementbecken und Lademaschine', k: 'Verbrauchte Brennelemente kühlen hier unter Wasser ab.',
      p: [
        'Das Becken liegt direkt neben dem Reaktor in der Stahlkugel. Beim Wechsel wird auch der Raum über dem Reaktor geflutet. Dann hebt die orange Lademaschine jedes Brennelement unter Wasser hinüber.',
        'Mehrere Meter Wasser über den Gestellen schirmen die Strahlung ab. Nach einigen Jahren ist die Wärme so weit gesunken, dass die Brennelemente in Castor-Behälter umziehen können.',
        'Farben und Form der Lademaschine sind Fotos aus der Anlage nachempfunden. Die Vorderwand des Beckens ist weggelassen.',
      ],
      z: [['Lage', 'im Sicherheitsbehälter'], ['Lademaschine', 'fährt auf Schienen über Becken und Reaktor'], ['Rundlaufkran darüber', 'für Deckel und schwere Teile'], ['Beckengröße im Modell', 'angenommen']],
      q: ['isb'],
    },
    huelle: {
      t: 'Sicherheitsbehälter und Kuppel', k: 'Eine Stahlkugel schließt den Reaktor ein, eine dicke Betonhülle schützt sie von außen.',
      p: [
        'Die Kugel ist der gasdichte Abschluss. Bricht eine Leitung, nimmt sie den Dampf auf und hält ihn fest.',
        'Die sichtbare Kuppel ist die zweite Hülle. Der Stahlbeton schützt gegen Einwirkungen von außen, auch gegen den Absturz eines Flugzeugs. Der Raum zwischen beiden wird abgesaugt und gefiltert.',
        'Im Modell fehlt vorn fast die Hälfte. Auf der Schnittfläche siehst du beide Hüllen und den Ringraum dazwischen.',
      ],
      z: [['Stahlkugel', '56 m Durchmesser innen'], ['Stahlwand', '38 mm'], ['Betonhülle', '1,80 m dick'], ['Durchmesser außen', 'ca. 65 m, aus dem Lageplan'], ['Höhe', 'ca. 60 m, geschätzt']],
      q: ['isb', 'ibr'],
    },
    sicherheit: {
      t: 'Notkühlung und Notstrom', k: 'Vier getrennte Systeme können den Reaktor kühlen, wenn etwas ausfällt.',
      p: [
        'Fällt der Druck nach einem Leck stark ab, drücken acht Druckspeicher ihr Wasser von allein in den Kreislauf. Danach fördern Pumpen Wasser aus Flutbecken im Ringraum nach.',
        'Fällt auch das Stromnetz aus, starten vier große Dieselmotoren. Vier weitere Diesel stehen in einem eigenen, geschützten Gebäude und versorgen die Dampferzeuger mit Wasser.',
        'Jedes System ist vierfach und räumlich getrennt vorhanden. Wartung oder ein Defekt an einem Strang schalten die anderen nicht aus.',
      ],
      z: [['Druckspeicher', '8 mit je 34 m³'], ['Flutbecken', '4 mit je rund 450 m³'], ['Notstromdiesel', '4'], ['Notspeisediesel', '4'], ['Anordnung im Modell', 'vereinfacht']],
      q: ['igrs', 'ist', 'isb'],
    },
    dampf: {
      t: 'Frischdampf', k: 'Vier Leitungen führen den Dampf zur Turbine.',
      p: [
        'Jeder Dampferzeuger hat eine eigene Leitung. Zwischen Reaktorgebäude und Maschinenhaus liegt die Armaturenkammer. Dort sitzen Ventile, die jede Leitung in Sekunden schließen können.',
        'Steigt der Dampfdruck zu hoch, blasen Sicherheitsventile über das Dach ab. Auf dem Dach stehen dafür Schalldämpfer. Der Dampf ist im normalen Betrieb nicht radioaktiv.',
        'Anders als im Kohlekraftwerk ist der Dampf kaum überhitzt und viel kühler, 280 statt rund 600 Grad. Deshalb ist der Wirkungsgrad niedriger, und es braucht etwa doppelt so viel Dampf je Kilowattstunde.',
      ],
      z: [['Leitungen', '4'], ['Druck', 'ca. 64 bar'], ['Temperatur', 'ca. 280 °C'], ['Menge', 'ca. 2.200 kg/s'], ['Rohrwege', 'angenommen']],
      q: ['isb', 'ist', 'ibr'],
    },
    turbine: {
      t: 'Dampfturbine', k: 'Ein Hochdruckteil und drei Niederdruckteile drehen gemeinsam eine Welle.',
      p: [
        'Der Dampf tritt in jedem Teil in der Mitte ein und strömt nach beiden Seiten. So heben sich die Kräfte längs der Welle auf. Im Hochdruckteil sinkt der Druck von 64 auf 11 bar, danach geht es weiter in die drei großen Niederdruckteile.',
        'Zum Kondensator hin werden die Schaufeln immer länger, weil sich der Dampf stark ausdehnt.',
        'Die Welle dreht mit 1.500 Umdrehungen pro Minute, halb so schnell wie im Kohlekraftwerk. Bei so viel Dampf braucht man sehr lange Schaufeln, die bei 3.000 Umdrehungen zu stark belastet wären. Im Modell läuft sie stark verlangsamt.',
      ],
      z: [['Teile', '1 Hochdruck, 3 Niederdruck, alle zweiflutig'], ['Drehzahl', '1.500 U/min'], ['Eintritt', '64,3 bar'], ['Nach dem Hochdruckteil', '11,3 bar'], ['Länge des Turbosatzes', 'ca. 65 m'], ['Schaufeln', 'Anzahl und Form vereinfacht']],
      q: ['ibr', 'ist', 'isb'],
    },
    wazu: {
      t: 'Wasserabscheider und Zwischenüberhitzer', k: 'Sie trocknen den Dampf, bevor er in die Niederdruckteile strömt.',
      p: [
        'Im Hochdruckteil kondensiert schon ein Teil des Dampfes zu feinen Tröpfchen. Sie würden die Schaufeln der nächsten Stufen wie ein Sandstrahl abtragen.',
        'Die beiden stehenden Behälter scheiden das Wasser ab und erwärmen den Dampf mit etwas Frischdampf. Danach verteilen ihn dicke Leitungen auf die drei Niederdruckteile.',
        'Auf Fotos aus Isar 2 ragen sie silbern gedämmt durch den Hallenboden, so sind sie auch im Modell gezeigt.',
      ],
      z: [['Anzahl', '2, nach Fotos'], ['Druck', 'ca. 11 bar'], ['Heizung', 'Frischdampf'], ['Abgeschiedenes Wasser', 'geht zurück in den Speisewasserkreislauf']],
      q: ['isb', 'ibr'],
    },
    kondensator: {
      t: 'Kondensator', k: 'Unter der Turbine wird der Dampf wieder zu Wasser.',
      p: [
        'Unter jedem Niederdruckteil hängt ein Kondensator. Durch seine Rohre fließt Kühlwasser, außen schlägt sich der Dampf nieder.',
        'Dabei entsteht fast ein Vakuum. Es zieht den Dampf durch die Turbine und bringt einen großen Teil der Leistung.',
        'Rund zwei Drittel der Reaktorwärme gehen hier an das Kühlwasser über. Das ist kein Mangel der Technik allein, sondern folgt aus der niedrigen Dampftemperatur.',
      ],
      z: [['Druck', '0,056 bar'], ['Kühlfläche', '96.000 m²'], ['Kühlwasser', '60.000 kg/s'], ['Erwärmung', 'ca. 10 °C (gerechnet)'], ['Wasserführung', 'vereinfacht']],
      q: ['ibr', 'ist'],
    },
    speisewasser: {
      t: 'Kondensat und Speisewasser', k: 'Das Wasser wird vorgewärmt und zurück in die Dampferzeuger gepumpt.',
      p: [
        'Pumpen holen das Kondensat unter der Turbine ab und drücken es durch Vorwärmer in den Speisewasserbehälter. Geheizt wird mit Dampf, der an der Turbine abgezweigt wird.',
        'Im Behälter wird auch gelöste Luft entfernt, damit die Rohre nicht rosten. Von dort fördern die Speisewasserpumpen das Wasser mit hohem Druck in die vier Dampferzeuger.',
        'Drei Pumpen sind gezeigt. Zwei reichen für Volllast, die dritte steht bereit. So beschreibt es die Risikostudie für einen vergleichbaren Reaktor.',
      ],
      z: [['Weg', 'Kondensator, Vorwärmer, Behälter, Pumpen, Vorwärmer, Dampferzeuger'], ['Menge', 'ca. 2.200 kg/s'], ['Speisewasserpumpen', '3, davon 2 in Betrieb'], ['Lage in der Halle', 'angenommen']],
      q: ['isb', 'igrs'],
    },
    generator: {
      t: 'Generator', k: 'Er macht aus der Drehung Drehstrom mit 27.000 Volt.',
      p: [
        'Der Läufer ist ein großer Elektromagnet. Er dreht sich im Ständer und erzeugt in dessen drei Wicklungen Drehstrom.',
        'Weil die Welle nur 25-mal pro Sekunde umläuft, hat der Läufer vier Pole statt zwei. So kommen trotzdem 50 Schwingungen pro Sekunde heraus.',
        'Am Ende der Welle sitzt der Erreger. Er liefert den Gleichstrom für den Läufer. Drei dicke Rohre, eines je Phase, führen den Strom zu den Transformatoren.',
      ],
      z: [['Scheinleistung', '1.640 MVA'], ['Leistung brutto', '1.485 MW'], ['Spannung', '27 kV'], ['Strom', '35 kA je Phase'], ['Läufer', 'vierpolig, 1.500 U/min'], ['Farbe', 'angenommen']],
      q: ['ibr', 'ist'],
    },
    trafo: {
      t: 'Transformatoren und Netz', k: 'Sie heben die Spannung auf 380.000 Volt.',
      p: [
        'Bei hoher Spannung fließt für dieselbe Leistung weniger Strom, und die Leitungen werden weniger warm. Die Maschinentransformatoren stehen direkt neben dem Maschinenhaus.',
        'Von dort führt eine Freileitung um das Kraftwerk herum zur Schaltanlage im Osten. Jede Leitung besteht aus drei Phasen.',
        'Kleinere Transformatoren versorgen das Kraftwerk selbst. Es braucht rund 75 Megawatt, vor allem für die großen Pumpen. Fällt das Hauptnetz aus, hilft ein zweites Netz mit 110 Kilovolt.',
      ],
      z: [['Spannung', '27 auf 380 kV'], ['Eigenbedarf', 'ca. 75 MW (brutto minus netto)'], ['Reservenetz', '110 kV'], ['Zahl der Transformatoren', 'angenommen'], ['Verlauf der Freileitung', 'nach dem Lageplan, vereinfacht']],
      q: ['isb', 'ibr', 'igrs'],
    },
    kuehlturm: {
      t: 'Kühlturm', k: 'Er gibt die Abwärme an die Luft ab. Was oben herauskommt, ist Wasserdampf.',
      p: [
        'Das erwärmte Kühlwasser wird im Turm nach oben gepumpt und rieselt über viele Platten nach unten. Von der Seite strömt Luft hinein, nimmt Wärme und etwas Wasser auf und steigt von selbst auf.',
        'Die Schalenform macht den dünnen Beton steif und hilft dem Zug. Unten sammelt ein Becken das abgekühlte Wasser. Pumpen schicken es zurück zum Kondensator.',
        'Das Kühlwasser ist der dritte Kreislauf und kommt weder mit dem Reaktorwasser noch mit dem Turbinendampf in Berührung. Was verdunstet, wird aus der Isar ersetzt.',
      ],
      z: [['Höhe', '165 m'], ['Durchmesser unten', 'ca. 145 m'], ['Durchmesser oben', 'ca. 86 m'], ['Kühlwasser', '60.000 kg/s'], ['Leitungen zum Maschinenhaus', 'unterirdisch, Verlauf angenommen']],
      q: ['ibr', 'isb'],
    },
    warte: {
      t: 'Warte', k: 'Von diesem Raum aus wurde die ganze Anlage gesteuert.',
      p: [
        'Die Warte liegt im Schaltanlagengebäude neben dem Reaktor. Rund um die Uhr überwachte eine Schicht Reaktor, Turbine und Netz.',
        'Vieles läuft automatisch. Das Reaktorschutzsystem schaltet bei bestimmten Messwerten von selbst ab und braucht dafür niemanden am Pult.',
        'In den Geschossen darunter stehen Schaltschränke und Batterien. Die Einrichtung ist im Modell nur angedeutet.',
      ],
      z: [['Lage', 'Schaltanlagengebäude'], ['Gebäude', 'ca. 73 × 24 m, aus dem Lageplan'], ['Einrichtung, Geschosse', 'angenommen']],
      q: ['isb'],
    },
    hilfsanlage: {
      t: 'Hilfsanlagengebäude und Fortluftkamin', k: 'Hier werden Wasser und Luft aus dem Kontrollbereich gereinigt.',
      p: [
        'Das Gebäude schließt sich an die Kuppel an. Darin stehen Filter, Tanks und Anlagen, die das Reaktorwasser reinigen und seinen Borgehalt einstellen.',
        'Die Luft aus dem Kontrollbereich läuft über Filter und wird dann gemessen. Erst danach verlässt sie die Anlage über den hohen Kamin. Rauch kommt hier nicht heraus, verbrannt wird nichts.',
      ],
      z: [['Kamin', 'ca. 160 m hoch'], ['Gebäude', 'ca. 75 × 80 m, L-förmig'], ['Höhe des Gebäudes', 'geschätzt']],
      q: ['isb'],
    },
    maschinenhaus: {
      t: 'Maschinenhaus', k: 'Die große Halle für Turbine, Generator und den Wasser-Dampf-Kreislauf.',
      p: [
        'Die Turbine steht hoch über dem Boden auf einem eigenen Betontisch. Darunter ist Platz für die Kondensatoren und die vielen Leitungen.',
        'Die Welle zeigt auf das Reaktorgebäude. Sollte je ein Schaufelstück davonfliegen, fliegt es quer zur Welle und damit am Reaktor vorbei.',
        'Der gelbe Hallenkran hebt bei Revisionen Gehäuse und Läufer. Auf dem Dach sitzen viele Lüfter, denn die Maschinen heizen die Halle kräftig auf.',
      ],
      z: [['Länge', 'ca. 90 m, aus dem Lageplan'], ['Breite', 'ca. 49 m, aus dem Lageplan'], ['Höhe', 'ca. 35 m, geschätzt'], ['Farben innen', 'nach Fotos aus der Anlage']],
      q: ['isb'],
    },
  },
};
KERN.ctl = {
  label: 'Last des Blocks', min: 0, max: 100, step: 1, value: 100, out: (v) => zahl(v) + ' %',
  state: kernBetrieb,
  curve: { x: [0, 100], y: [0, 45], xt: [0, 20, 40, 60, 80, 100], yt: [[35.7, '35,7 %']], f: (l) => kernBetrieb(l).eta, mark: (b) => [b.l, b.eta], aria: 'Elektrischer Wirkungsgrad in Prozent über der Last in Prozent, vereinfacht' },
  read: (b) => ({ rows: [
    ['Reaktorwärme', zahl(Math.round(b.th / 10) * 10), 'MW'], ['Generator brutto', zahl(b.br), 'MW'], ['Netto ins Netz', zahl(b.net), 'MW'], ['Wirkungsgrad', b.on ? zahl(b.eta, 1) : '–', '%'],
    ['Wasser heiß', b.on ? zahl(b.heiss) : '–', '°C'], ['Wasser kalt', b.on ? zahl(b.kalt) : '–', '°C'], ['Dampf', zahl(Math.round(b.dampf / 10) * 10), 'kg/s'], ['Gespaltenes Uran', b.on ? zahl(b.uran, 1) : '–', 'kg/Tag']], st: b.st }),
};
