/* Texte und Betriebsmodell zum Elektrolyseur (Vorbild Trailblazer, Oberhausen: ein Elyzer-P-300-Array mit 24 Stacks) */
export const ELY_QUELLEN = {
  eom: ['Omterra (früher Siemens Energy), PEM-Elektrolyseure', 'https://www.omterra.com/global/en/home/products/pem-electrolyzers.html'],
  etb: ['Omterra, Reportage zum Trailblazer', 'https://www.omterra.com/global/en/home/stories/renewable-hydrogen-trailblazer.html'],
  eal: ['Air Liquide, Trailblazer', 'https://www.airliquide.com/trailblazer-electrolyzer'],
  edn: ['Air Liquide bei der dena, Trailblazer (Dezember 2023)', 'https://www.dena.de/fileadmin/dena/Dokumente/Pdf/Wasserstoff_Regionalkonferenz_Rhein_Ruhr/Frank_Balzer_Regionalkonferenz_Rhein-Ruhr_07.12.23_in_Essen_-_Trailblazer_Praesentation_FINAL.pptx.pdf'],
  ebr: ['Omterra, Broschüre Elyzer P-300', 'https://assets.omterra.com/dam/8ee01fb6-0bdc-4c74-ae54-b4b6013dd383/brochure-electrolyzer-p360-pdf_Original%20file.pdf'],
  etn: ['Siemens Energy beim TenneT-Kundenforum 2021, Regelfähigkeit', 'https://netztransparenz.tennet.eu/fileadmin/user_upload/The_Electricity_Market/German_Market/Grid_customers/Kundenforum_2021/4_Kundenforum_30_11_21_Vortrag_Regelfaehigkeit_Elektrolyse.pdf'],
  epf: ['Siemens Energy, PEM-Elektrolyseure und Anwendungen (2020)', 'https://portafolioenergia.cl/wp-content/uploads/2020/10/20200930-SE-NEB-PEM-Electrolyzer-and-Applications_EW.pdf'],
  ewp: ['Siemens Energy, Wirkungsgrad von Elektrolyseuren', 'https://assets.siemens-energy.com/dam/3690f053-5be1-4ecd-83a2-b30800a2edc9/Electrolyzer_Technicalpaper_Efficiency-pdf_Original%20file.pdf'],
  eis: ['Fraunhofer ISE, Kostenstudie Elektrolyse (2021)', 'https://www.ise.fraunhofer.de/content/dam/ise/de/documents/publications/studies/2021_CATF_Report_Electrolysis_final.pdf'],
  e36: ['Omterra, Datenblatt Elyzer P-360', 'https://assets.omterra.com/dam/42b0bc06-fcb0-4bc1-b3d1-b50000f7ae77/Elyzer-P-360-factsheet-pdf_Original%20file.pdf'],
  ebs: ['BASF, 54-MW-Elektrolyseur in Betrieb (März 2025)', 'https://www.basf.com/global/de/media/news-releases/2025/03/p-25-046'],
};

export const ELY = {
  id: 'elektrolyseur',
  firmen: [['Betreiber', 'Air Liquide'], ['Elektrolyseur, bis 2026 Siemens Energy', 'Omterra']],
  name: 'Elektrolyseur',
  modell: 'Vorbild Trailblazer Oberhausen · 20 MW, 24 Stacks',
  kurz: 'Der Trailblazer in Oberhausen spaltet seit 2024 Wasser mit Strom in Wasserstoff und Sauerstoff und speist beide Gase in bestehende Rohrnetze ein. Die 24 Stacks stammen von Omterra, bis 2026 Siemens Energy. Klick auf ein Bauteil oder einen Punkt.',
  kpi: [['20', 'MW', 'Anlage'], ['24', '', 'Stacks'], ['335', 'kg/h', 'Wasserstoff'], ['75,5', '%', 'Wirkungsgrad (Brennwert)']],
  fakten: [
    ['Betreiber', 'Air Liquide'],
    ['Elektrolyseur', 'Elyzer P-300, laut Datenblatt 17,5 MW mit Trafo und Gleichrichter, damit rechnet der Regler'],
    ['Verfahren', 'PEM: Protonen-Austausch-Membran'],
    ['Wasserstoff im Jahr', 'bis zu 2.900 t'],
    ['Sauerstoff', '2.680 kg/h'],
    ['Größere Anlage derselben Bauart', 'BASF Ludwigshafen, 54 MW, 72 Stacks'],
    ['Gebäude und Anordnung', 'angenommen, kein öffentlicher Lageplan'],
    ['Im Modell weggelassen', 'Erdungsleitungen, Steuerkabel der Ventile und Messgeräte, Beleuchtung'],
  ],
  src: ['etb', 'eal', 'edn', 'ebr', 'etn', 'ebs'],
  order: ['zelle', 'schichten', 'stack', 'array', 'wasser', 'kuehlung', 'msv', 'trafo', 'gleichrichter', 'h2', 'verdichter', 'reinigung', 'pipeline', 'sauerstoff', 'sicherheit'],
  inner: ['stack', 'array', 'wasser', 'trafo', 'gleichrichter', 'h2', 'verdichter', 'msv'],
  teile: {
    zelle: {
      t: 'Elektrolysezelle', k: 'Das Herzstück: ein Paket dünner Schichten, in dem Wasser zerlegt wird.',
      p: [
        'Im Modell ist eine Zelle auseinandergezogen. In der Mitte liegt die Membran, eine Kunststofffolie, die Protonen durchlässt, Gase aber fast vollständig trennt. Auf beiden Seiten ist sie hauchdünn mit einem Katalysator beschichtet: Iridium an der Anode, Platin an der Kathode.',
        'Außen folgt je eine poröse Schicht. Sie bringt Wasser heran, lässt Gas heraus und leitet den Strom. Auf der Sauerstoffseite besteht sie aus Titan, weil Kohlenstoff dort korrodieren würde. Auf der Wasserstoffseite genügt Kohlenstoffvlies.',
        'Den Abschluss bilden die Bipolarplatten. Ihre Kanäle verteilen das Wasser und sammeln die Gase. Eine Platte ist zugleich Kathode der einen und Anode der nächsten Zelle, daher der Name.',
        'Iridium zählt zu den seltensten Metallen der Erde. Deshalb wird daran gearbeitet, mit weniger davon auszukommen.',
      ],
      z: [['Mindestspannung', '1,23 V (theoretisch, 25 °C)'], ['Ohne Abwärme und Heizung', '1,48 V'], ['Bei Volllast', 'ca. 1,88 V (berechnet)'], ['Membran', 'typisch 100 bis 200 µm dick'], ['Iridium an der Anode', 'typisch rund 2 mg/cm²'], ['Platin an der Kathode', 'typisch rund 1 mg/cm²'], ['Aktive Fläche', 'ca. 0,3 m² (angenommen)'], ['Hersteller', 'nennt Zellmaße und Zellzahl nicht']],
      q: ['ewp', 'eis'],
    },
    schichten: {
      t: 'Blick in die Zelle', k: 'Hier läuft die Reaktion: rund 2.500-fach vergrößerter Schnitt.',
      p: [
        'Links an der Anode zerfallen zwei Wassermoleküle: 2 H₂O → O₂ + 4 H⁺ + 4 e⁻. Der Sauerstoff perlt durch das Titan zurück in den Kanal. Die vier Protonen wandern durch die Membran.',
        'Elektronen lässt die Membran nicht durch. Sie müssen außen herum, und genau dort sitzt der Gleichrichter und schiebt sie mit seiner Spannung an. In der Anlage führt der Weg erst durch alle anderen Zellen der Reihe.',
        'Rechts an der Kathode treffen sich beide wieder: 4 H⁺ + 4 e⁻ → 2 H₂. Du kannst mitzählen: Aus zwei Wassermolekülen entstehen immer zwei Wasserstoff- und ein Sauerstoffmolekül.',
        'Die Protonen schleppen etwas Wasser mit durch die Membran. Deshalb kommt der Wasserstoff feucht heraus und muss später getrocknet werden. Die Teilchen sind riesig übertrieben gezeichnet, das mitgeschleppte Wasser fehlt im Bild.',
      ],
      z: [['Anode (Pluspol)', '2 H₂O → O₂ + 4 H⁺ + 4 e⁻'], ['Kathode (Minuspol)', '4 H⁺ + 4 e⁻ → 2 H₂'], ['Titanschicht', '300 µm (angenommen)'], ['Katalysatorschichten', 'je 10 µm (angenommen)'], ['Membran', '180 µm (angenommen)'], ['Kohlenstoffvlies', '300 µm (angenommen)'], ['Maßstab', 'Schichtdicken untereinander maßstäblich']],
      q: ['eis', 'ewp'],
    },
    stack: {
      t: 'Stack', k: 'Viele Zellen hintereinander, zwischen zwei Stahlplatten verspannt.',
      p: [
        'Eine einzelne Zelle braucht keine 2 V. Damit man mit vernünftigen Spannungen arbeiten kann, liegen viele Zellen Platte an Platte und elektrisch in Reihe. Schwere Endplatten und Zuganker pressen das Paket zusammen, damit es dicht bleibt und der Strom gut durchkommt.',
        'Weil die Stacks unter Spannung stehen, ruhen sie auf Isolatoren, und in jedem Rohranschluss sitzt ein Stück aus Kunststoff. Bewegliche Kupferbänder verbinden einen Stack mit dem nächsten. Die grüne Leiste misst die Spannung jeder Zelle, ihr Kabel läuft zu den Leittechnikschränken.',
        'Durch jede Zelle fließt derselbe Strom. Die Wasserstoffmenge hängt fast nur von ihm ab, die Spannung bestimmt, wie viel Energie man dafür zahlt.',
        'Gebaut werden die Stacks in Berlin, in einem gemeinsamen Werk mit Air Liquide. Sie altern langsam: Die Spannung steigt über die Jahre, die Anlage braucht mehr Strom für dieselbe Menge Gas. Dann lassen sich einzelne Stacks tauschen.',
      ],
      z: [['Anzahl', '24'], ['Leistung', 'je ca. 0,7 MW (berechnet)'], ['Wasserstoff', 'je ca. 14 kg/h (berechnet)'], ['Mindestlast eines Stacks', '40 %'], ['Ausgelegt für', '80.000 Volllaststunden'], ['Zellen im Modell', '50 je Stack (angenommen)'], ['Isolierstücke, Messleiste, Kupferbänder', 'üblicher Aufbau, angenommen'], ['Schaltung im Modell', '2 Reihen zu je 12 Stacks (angenommen)']],
      q: ['ebr', 'eal', 'etb'],
    },
    array: {
      t: 'Sauerstoffabscheider und Naturumlauf', k: 'Das Wasser kreist von selbst, ganz ohne Umwälzpumpe.',
      p: [
        'Durch die Stacks strömt viel mehr Wasser, als zerlegt wird. Es bringt Nachschub und trägt die Wärme fort. Oben verlässt ein Gemisch aus Wasser und Sauerstoffblasen den Stack und steigt in den liegenden Behälter. Dort trennen sich beide: Das Gas zieht nach oben ab, das Wasser sammelt sich unten.',
        'Die Blasen machen das Gemisch leichter als das Wasser im Fallrohr. Dieser Unterschied treibt den Kreislauf an. Auf dem Rückweg kühlt ein Wärmetauscher das Wasser, dann verteilen es zwei Leitungen unter den Stacks.',
        'Die 24 Stacks samt Behälter und Rohren heißen Array. Größere Anlagen stellen einfach mehrere davon nebeneinander.',
      ],
      z: [['Maße des Arrays', '15,0 × 7,5 × 3,7 m'], ['Umlauf', 'Naturumlauf, keine Pumpe, ein Wärmetauscher'], ['Druck am Ausgang', '100 mbar über Luftdruck'], ['Wassertemperatur', 'ca. 60 °C (angenommen)'], ['Lage der Rohre und Behälter', 'schematisch, nicht nach Zeichnung']],
      q: ['etn', 'epf', 'ebr'],
    },
    wasser: {
      t: 'Wasseraufbereitung', k: 'Leitungswasser wäre für die Membran viel zu schmutzig.',
      p: [
        'Gelöste Salze würden sich in der Membran festsetzen und sie unbrauchbar machen. Eine Umkehrosmose drückt das Wasser deshalb durch sehr feine Membranen, das salzreiche Restwasser fließt ab. Danach fangen Ionenaustauscher die letzten Reste ab. Im Tank steht vollentsalztes Wasser bereit.',
        'Für ein Kilogramm Wasserstoff werden rechnerisch 9 Liter Wasser zerlegt. Mit Verlusten sind es rund 10 Liter. Eine Pumpe füllt genau diese Menge in den Abscheider nach.',
        'Das Wasser, das mit den Protonen auf die Wasserstoffseite gelangt, wird dort abgeschieden und kommt hierher zurück.',
      ],
      z: [['Bedarf', '10 l vollentsalztes Wasser je kg Wasserstoff'], ['Bei Volllast', 'ca. 3,4 m³ je Stunde (berechnet)'], ['Stufen', 'Umkehrosmose, Ionenaustauscher, Tank'], ['Aufbau im Modell', 'üblicher Aufbau, angenommen']],
      q: ['ebr', 'etn', 'eis'],
    },
    kuehlung: {
      t: 'Kühlung', k: 'Rund ein Fünftel des Stroms wird in den Stacks zu Wärme.',
      p: [
        'Alles, was die Zellspannung über 1,48 V liegt, heizt das Wasser auf. Der Wärmetauscher im Array gibt diese Wärme an einen zweiten, getrennten Kreislauf ab. Pumpen schicken ihn zu den Rückkühlern hinter der Halle, wo Ventilatoren Außenluft durch Lamellen saugen.',
        'Etwa 60 °C sind für viele Wärmenetze zu wenig, mit einer Wärmepumpe oder in einem Niedertemperaturnetz aber nutzbar. Ob das in Oberhausen geschieht, ist nicht belegt.',
      ],
      z: [['Abwärme der Stacks bei Volllast', 'ca. 3,7 MW (berechnet)'], ['Kreisläufe', 'getrennt: Reinstwasser und Kühlwasser'], ['Rückkühler', 'trocken, Bauart angenommen'], ['Ventilatoren', 'laufen im Modell mit der Last']],
      q: ['ewp', 'epf'],
    },
    msv: {
      t: 'Mittelspannung und Netzfilter', k: 'Der Strom kommt über Kabel an und wird geschützt verteilt.',
      p: [
        'Die Anlage hängt am Mittelspannungsnetz des Standorts. Leistungsschalter in der Schaltanlage trennen sie bei einem Fehler in Sekundenbruchteilen ab. Dort teilen Sammelschienen den Strom auf fünf Abgänge auf: Transformator des Elektrolyseurs, Netzfilter, Wasserstoffverdichter, Sauerstoffstrecke und Eigenbedarf. Den Eigenbedarf bringt ein kleiner Trafo im selben Gebäude auf Niederspannung, daran hängen Pumpen, Ventilatoren und Steuerung.',
        'Zum Transformator führen drei Kabel, eines je Phase. Wo ein Kabel an eine offene Schiene oder Durchführung anschließt, sitzt ein Endverschluss. Er verhindert Überschläge am Ende der Isolierung.',
        'Ein Gleichrichter nimmt den Strom nicht als saubere Sinuskurve auf. Es entstehen Oberschwingungen, die andere Geräte im Netz stören. Der Filter im Freien schließt sie kurz: Je Phase bilden Spule und Kondensatoren einen Schwingkreis, der auf die Störfrequenz abgestimmt ist. Nebenbei liefert er Blindleistung. Hinter den Spulen sind die drei Phasen zum Sternpunkt verbunden. Streifen gibt es hier keine, weil der Filter kaum Energie verbraucht.',
      ],
      z: [['Belegt', 'Mittelspannungsversorgung, Oberschwingungsfilter, Hilfsbetriebe'], ['Spannungshöhe', 'nicht veröffentlicht'], ['Schaltfelder im Modell', '6: Einspeisung und 5 Abgänge (angenommen)'], ['Kabel, Filter, Eigenbedarfstrafo', 'üblicher Aufbau, angenommen'], ['Regelbarkeit', 'bis 10 % der Leistung je Sekunde']],
      q: ['edn', 'ebr'],
    },
    trafo: {
      t: 'Stromrichtertransformator', k: 'Macht aus Mittelspannung wenige Hundert Volt und sehr viel Strom.',
      p: [
        'Der Transformator hat eine Wicklung für die Mittelspannung und zwei getrennte für die beiden Gleichrichter. Eine davon ist im Stern, die andere im Dreieck geschaltet. Dadurch sind ihre Spannungen um 30° gegeneinander verschoben. In der Innenansicht siehst du beides: Die oberen Wicklungen enden gemeinsam an einer Schiene, dem Sternpunkt. Bei den unteren führt das Ende jeder Wicklung zum Anfang der nächsten, das ist das Dreieck.',
        'Das hat einen praktischen Nutzen: Die stärksten Oberschwingungen der beiden Gleichrichter heben sich im Transformator gegenseitig auf. Fachleute nennen das zwölfpulsig.',
        'Auf der Seite zur Halle fließen je Leiter rund 6.000 A. Deshalb steht der Transformator direkt an der Wand, und statt Kabeln führen dicke Schienen hinein: drei Phasen je Gleichrichter, zusammen sechs.',
      ],
      z: [['Aufgabe', 'Trafo des Elektrolyseurs, belegt'], ['Oberspannung', 'im Stern geschaltet (angenommen)'], ['Unterspannung geschaltet', 'Stern und Dreieck, 12-pulsig (üblich, angenommen)'], ['Unterspannung', '900 V (angenommen)'], ['Strom je Leiter', 'ca. 6,1 kA bei Volllast (berechnet)'], ['Kühlung', 'Öl mit Radiatoren']],
      q: ['edn', 'ebr'],
    },
    gleichrichter: {
      t: 'Gleichrichter', k: 'Elektrolyse braucht Gleichstrom, das Netz liefert Drehstrom.',
      p: [
        'Sechs Thyristoren je Gleichrichter lassen immer die beiden Phasen durch, zwischen denen gerade die passende Spannung liegt. Aus drei Sinuskurven wird so eine Gleichspannung mit sechs kleinen Wellen je Netzperiode. Eine Drossel, die Kupferspule im Schrank, glättet den Strom. Die Anzeige über dem Schrank zeigt beides stark verlangsamt.',
        'Zündet man die Thyristoren etwas später, sinkt die Spannung und mit ihr der Strom. Über diesen Zündwinkel wird die Wasserstoffmenge geregelt. Am Regler unten siehst du, wie er sich ändert.',
        'Statt Thyristoren bietet der Hersteller auch Transistoren (IGBT) an. Sie belasten das Netz weniger. Für Oberhausen ist die Bauart nicht veröffentlicht, die Netzfilter sprechen für Thyristoren.',
        'Die Streifen auf den Leitungen: gelb Drehstrom in drei Leitern, grün Gleichstrom, jeweils in Richtung vom Pluspol durch die Stacks zum Minuspol.',
      ],
      z: [['Anzahl im Modell', '2, je einer für 12 Stacks (angenommen)'], ['Gleichspannung', 'ca. 1.130 V bei Volllast (berechnet)'], ['Gleichstrom', 'ca. 7,5 kA je Reihe (berechnet)'], ['Bauart', 'Thyristor oder IGBT'], ['Innenaufbau', 'vereinfacht, ohne Sicherungen und Kühlwasser der Thyristoren']],
      q: ['ebr', 'edn', 'eis'],
    },
    h2: {
      t: 'Wasserstoffabscheider und Puffer', k: 'Trennt Tropfen vom Gas und gleicht Schwankungen aus.',
      p: [
        'Zwei Sammelleitungen bringen den feuchten Wasserstoff aus beiden Stackreihen zusammen. Im stehenden Behälter fallen Wassertropfen nach unten und laufen zur Aufbereitung zurück. Oben strömt das Gas weiter.',
        'Draußen stehen drei Pufferbehälter. Weil das Gas fast noch Umgebungsdruck hat, passt wenig hinein: Bei voller Leistung ist der Vorrat im Modell nach gut einer Minute durchgeströmt. Das reicht, damit der Verdichter bei schnellen Laständerungen ruhig weiterläuft.',
      ],
      z: [['Druck', '100 mbar über Luftdruck'], ['Menge bei Volllast', '335 kg/h, ca. 3.700 Nm³/h'], ['Puffer im Modell', '3 × 22 m³ (angenommen)'], ['Belegt', 'Niederdruckpuffer in der Referenzanlage des Herstellers']],
      q: ['ebr', 'eom'],
    },
    verdichter: {
      t: 'Wasserstoffverdichter', k: 'Bringt das Gas in mehreren Stufen auf Pipelinedruck.',
      p: [
        'Wasserstoff ist das leichteste Gas und lässt sich mit Schaufelrädern nur mühsam verdichten. Bei dieser Menge sind Kolbenverdichter üblich. Drei Stufen drücken das Gas nacheinander zusammen, dazwischen wird es gekühlt, weil es sich beim Verdichten stark erhitzt.',
        'Für den Weg von 0,1 auf 20 bar Überdruck braucht es rund ein halbes Megawatt, etwa 3 % des Stroms. Neuere Elektrolyseure sparen einen Teil davon: Der Elyzer P-360 desselben Herstellers liefert die Gase bereits mit 10 bar.',
      ],
      z: [['Druck am Ziel', '20 bar'], ['Leistung', 'ca. 0,5 MW (geschätzt)'], ['Bauart', 'Kolben, dreistufig (angenommen)'], ['Im Modell weggelassen', 'Kühlwasseranschlüsse der Zwischenkühler'], ['Reserve', 'in der Referenzanlage ein zweiter Verdichter, wahlweise']],
      q: ['edn', 'ebr', 'e36'],
    },
    reinigung: {
      t: 'Feinreinigung und Trocknung', k: 'Entfernt die letzten Spuren von Sauerstoff und Wasser.',
      p: [
        'Etwas Sauerstoff gelangt immer durch die Membran in den Wasserstoff. Im ersten Behälter, dem DeOxo, verbindet er sich an einem Palladium-Katalysator mit ein wenig Wasserstoff wieder zu Wasser. Danach kühlt das Gas ab.',
        'Dann folgen zwei gleiche Türme mit einem Trockenmittel. Einer nimmt die Feuchtigkeit auf, der andere wird inzwischen mit warmem Gas wieder getrocknet. Nach einigen Stunden tauschen sie die Rollen. Im Modell trocknet gerade der linke.',
      ],
      z: [['Reinheit', 'bis 99,999 % (trockenes Gas)'], ['Katalysator', 'typisch Palladium'], ['Reaktion im DeOxo', '2 H₂ + O₂ → 2 H₂O'], ['Aufbau im Modell', 'üblicher Aufbau, angenommen']],
      q: ['ebr', 'edn', 'eis'],
    },
    pipeline: {
      t: 'Anschluss an die Pipeline', k: 'Hier geht der Wasserstoff ins Netz des Ruhrgebiets.',
      p: [
        'Eine Messstrecke erfasst Menge, Druck und Reinheit. Schließt der Absperrhahn, ist die Anlage vom Netz getrennt.',
        'Air Liquide betreibt in der Region rund 200 km Rohrleitungen für Wasserstoff und Sauerstoff, an denen Chemie- und Stahlwerke hängen. Bisher stammt der Wasserstoff in solchen Netzen meist aus Erdgas, wobei CO₂ entsteht. Trailblazer ist das erste Projekt, das erneuerbaren Wasserstoff in dieses bestehende Netz einspeist.',
        'In einem Kilogramm Wasserstoff steckt so viel Energie wie in gut 3 Litern Diesel.',
      ],
      z: [['Druck', '20 bar'], ['Netz in der Region', 'rund 200 km für Wasserstoff und Sauerstoff'], ['Vermiedenes CO₂', 'laut Betreiber über 23.000 t im Jahr'], ['Heizwert', '33,3 kWh/kg, Brennwert 39,4 kWh/kg']],
      q: ['etb', 'edn', 'eal'],
    },
    sauerstoff: {
      t: 'Sauerstoffstrecke', k: 'Das zweite Produkt, achtmal so schwer wie der Wasserstoff.',
      p: [
        'Oft lassen Elektrolyseure den Sauerstoff einfach in die Luft. In Oberhausen wird er verdichtet, gereinigt und ebenfalls ins Rohrnetz gespeist. Stahlwerke und Chemie brauchen ihn in großen Mengen.',
        'Reiner Sauerstoff brennt nicht selbst, lässt aber fast alles heftig brennen, sogar Stahl. Leitungen müssen deshalb frei von Öl und Fett sein, und die Strecke liegt im Modell auf Abstand zum Wasserstoff.',
      ],
      z: [['Menge bei Volllast', '2.680 kg/h'], ['Druck', '4 bar'], ['Belegt', 'Verdichtung, Feinreinigung, Einspeisung'], ['Anordnung im Modell', 'angenommen']],
      q: ['etb', 'edn'],
    },
    sicherheit: {
      t: 'Lüftung und Sicherheit', k: 'Wasserstoff steigt sofort auf, also muss er oben hinaus.',
      p: [
        'Wasserstoff ist 14-mal leichter als Luft und zündet schon ab 4 % Anteil. In der Halle darf er sich nirgends sammeln. Sensoren unter dem Dach schlagen früh an, die Dachlüfter sorgen für ständigen Luftwechsel, und bei Alarm schaltet die Anlage ab.',
        'Beim Anfahren, beim Abschalten und im Störfall strömt Gas über Abblaseleitungen hoch über dem Dach ins Freie. Wasserstoff und Sauerstoff haben getrennte Maste mit viel Abstand.',
        'In der Zelle wacht eine Spannungsüberwachung: Fällt eine Zelle auf, wird abgeschaltet, bevor sich Gase über eine beschädigte Membran mischen können.',
      ],
      z: [['Zündfähig in Luft', '4 bis 77 % Wasserstoff'], ['Überwacht', 'jede Zelle einzeln (Herstellerangabe)'], ['Anfahren', 'unter 1 Minute'], ['Sensoren, Lüfter, Maste', 'üblicher Aufbau, angenommen']],
      q: ['epf', 'ebr'],
    },
  },
};

/* ---------- Betriebsmodell ----------
   Belegt: 17,5 MW, 335 kg/h, Mindestlast je Stack 40 %, 10 l Wasser je kg. Angenommen: 50 Zellen je Stack, 0,3 m² Zellfläche, 2 Reihen zu 12 Stacks,
   Verluste von Trafo und Gleichrichter zusammen 2,5 %, Hilfsbetriebe 0,2 MW. Die Zellkennlinie ist so gewählt, dass bei 17,5 MW genau 335 kg/h herauskommen. */
export const REIHE = { zellen: 600, flaeche: 3000, u2: 900 }; // je Stackreihe; Fläche in cm², u2 = Leiterspannung am Gleichrichter in V
const PN = 17.5, ETA_EL = 0.975, HILF = 0.2, KG = 0.037605; // KG: kg Wasserstoff je Stunde, Zelle und kA (Faraday)
const uZelle = (j) => 1.205 + 0.04 * Math.log(j / 0.0002) + 0.1183 * j; // V bei j in A/cm²: Gleichgewicht, Aktivierung, Widerstand
export function elektrolyse(l) {
  const n = l >= 40 ? 2 : l >= 20 ? 1 : 0, P = n ? l / 100 * PN : 0; // unter 40 % übernimmt eine Reihe allein, unter 20 % steht die Anlage bereit
  if (!n) return { l, n, P, j: 0, I: 0, U: 0, Ud: 0, alpha: 0, h2: 0, o2: 0, w: 0, eta: 0, qa: 0, last: 0, st: l > 0 ? 'Zu wenig Strom: unter 20 % steht die Anlage bereit' : 'Bereit, kein Gas' };
  const ziel = (P - HILF) * ETA_EL * 1e6 / n; let a = 0.01, b = 4;
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (uZelle(m) * m * REIHE.flaeche * REIHE.zellen < ziel) a = m; else b = m; }
  const j = (a + b) / 2, I = j * REIHE.flaeche / 1000, U = uZelle(j), Ud = U * REIHE.zellen, h2 = n * REIHE.zellen * KG * I * (1 - 0.02 / j);
  return { l, n, P, j, I, U, Ud, alpha: Math.acos(Math.min(1, Ud / (1.35 * REIHE.u2))) * 180 / Math.PI, h2, o2: h2 * 7.94, w: h2 * 10, eta: h2 * 39.4 / (P * 1000) * 100, qa: n * (Ud * I / 1e3) - h2 * 0.0394, last: l / 100,
    st: n === 1 ? 'Teillast: nur eine Reihe läuft, sonst läge jeder Stack unter 40 %' : l >= 100 ? 'Volllast, beide Reihen laufen' : 'Beide Reihen laufen' };
}
const zahl = (x, d = 0) => x.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
ELY.ctl = {
  label: 'Strombezug des Elektrolyseurs', min: 0, max: 100, step: 1, value: 85, out: (v) => zahl(v) + ' %',
  state: elektrolyse,
  curve: { x: [0, 100], y: [60, 90], xt: [0, 20, 40, 60, 80, 100], yt: [[75.5, '75,5 %']], f: (l) => Math.max(60, elektrolyse(l).eta), mark: (b) => [b.l, Math.max(60, b.eta)], aria: 'Wirkungsgrad bezogen auf den Brennwert in Prozent über dem Strombezug in Prozent' },
  read: (b) => ({ rows: [
    ['Leistung', zahl(b.P, 1), 'MW'], ['Wasserstoff', zahl(b.h2), 'kg/h'], ['Sauerstoff', zahl(b.o2), 'kg/h'], ['Reinstwasser', zahl(b.w), 'l/h'],
    ['Wirkungsgrad', b.n ? zahl(b.eta, 1) : '–', '% Brennwert'], ['Zellspannung', b.n ? zahl(b.U, 2) : '–', 'V'], ['Strom je Reihe', zahl(b.I, 1), 'kA'], ['Abwärme', zahl(b.qa, 1), 'MW']], st: b.st }),
};
