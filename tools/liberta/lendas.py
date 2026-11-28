# Base do modo Libertadores: campeões da América de 1960 a 2025, cada carta é uma versão (jogador + ano do título + clube).
# Notas próprias (régua 80–98), dadas pelo peso do jogador naquela campanha e pelo tamanho dele na história do torneio.
# Formato de cada linha:  Nome | pos | alternativas | país | clube | ano:nota ano:nota ...
# Só entram jogadores do elenco campeão de cada ano. Na dúvida sobre um nome, ele fica de fora.
DATA = r'''
# ---------- anos 60 ----------
Alberto Spencer | ST | CF | Equador | Peñarol | 1960:90 1961:91 1966:89
Luis Maidana | GK | | Uruguai | Peñarol | 1960:84 1961:84
William Martínez | CB | | Uruguai | Peñarol | 1960:85 1961:85
Néstor Gonçalves | CDM | CM | Uruguai | Peñarol | 1960:84 1961:85 1966:85
Luis Cubilla | RW | ST | Uruguai | Peñarol | 1961:85
Luis Cubilla | RW | ST | Uruguai | Nacional | 1971:88
José Sasía | ST | | Uruguai | Peñarol | 1961:85
Pedro Rocha | CAM | CM | Uruguai | Peñarol | 1966:89
Ladislao Mazurkiewicz | GK | | Uruguai | Peñarol | 1966:88
Juan Joya | RW | ST | Peru | Peñarol | 1966:84
Pelé | CF | ST CAM | Brasil | Santos | 1962:98 1963:97
Coutinho | ST | CF | Brasil | Santos | 1962:90 1963:89
Pepe | LW | LM | Brasil | Santos | 1962:88 1963:87
Zito | CDM | CM | Brasil | Santos | 1962:88 1963:88
Gilmar | GK | | Brasil | Santos | 1962:89 1963:88
Mauro Ramos | CB | | Brasil | Santos | 1962:87 1963:86
Dorval | RW | RM | Brasil | Santos | 1962:85 1963:85
Mengálvio | CM | CAM | Brasil | Santos | 1962:84 1963:84
Lima | RB | LB CDM | Brasil | Santos | 1962:83 1963:84
Miguel Ángel Santoro | GK | | Argentina | Independiente | 1964:84 1965:85 1972:86 1973:86 1974:85
Raúl Bernao | RW | RM | Argentina | Independiente | 1964:85 1965:85
Mario Rodríguez | ST | | Argentina | Independiente | 1964:84
Raúl Savoy | LW | LM | Argentina | Independiente | 1964:83
Tomás Rolan | LB | | Uruguai | Independiente | 1964:83
Roberto Perfumo | CB | | Argentina | Racing | 1967:89
Alfio Basile | CB | | Argentina | Racing | 1967:84
Juan Carlos Cárdenas | ST | | Argentina | Racing | 1967:85
Agustín Cejas | GK | | Argentina | Racing | 1967:84
Humberto Maschio | CAM | CM | Argentina | Racing | 1967:85
Juan Ramón Verón | LW | ST | Argentina | Estudiantes | 1968:88 1969:87 1970:86
Carlos Bilardo | CDM | CM | Argentina | Estudiantes | 1968:84 1969:84 1970:83
Alberto Poletti | GK | | Argentina | Estudiantes | 1968:83 1969:84 1970:84
Ramón Aguirre Suárez | CB | | Argentina | Estudiantes | 1968:83 1969:83 1970:83
Oscar Malbernat | LB | CB | Argentina | Estudiantes | 1968:82 1969:82 1970:82
Marcos Conigliaro | ST | | Argentina | Estudiantes | 1968:83 1969:84
# ---------- anos 70 ----------
Luis Artime | ST | | Argentina | Nacional | 1971:87
Atilio Ancheta | CB | | Uruguai | Nacional | 1971:86
Manga | GK | | Brasil | Nacional | 1971:87
Víctor Espárrago | CM | CDM | Uruguai | Nacional | 1971:84
Ricardo Bochini | CAM | CM | Argentina | Independiente | 1973:91 1974:92 1975:92 1984:90
Daniel Bertoni | RW | ST | Argentina | Independiente | 1973:85 1974:86 1975:87
Ricardo Pavoni | LB | | Uruguai | Independiente | 1972:85 1973:86 1974:86 1975:85
Francisco Sá | CB | | Argentina | Independiente | 1972:84 1973:85 1974:85 1975:85
Francisco Sá | CB | | Argentina | Boca Juniors | 1977:85 1978:84
Agustín Balbuena | RW | | Argentina | Independiente | 1972:83 1973:84
Rubén Galván | CM | CDM | Argentina | Independiente | 1973:83 1974:84
Nelinho | RB | RWB | Brasil | Cruzeiro | 1976:89
Jairzinho | RW | ST | Brasil | Cruzeiro | 1976:89
Joãozinho | LW | | Brasil | Cruzeiro | 1976:87
Palhinha | ST | | Brasil | Cruzeiro | 1976:88
Wilson Piazza | CB | CDM | Brasil | Cruzeiro | 1976:85
Dirceu Lopes | CAM | CM | Brasil | Cruzeiro | 1976:88
Raul Plassmann | GK | | Brasil | Cruzeiro | 1976:85
Hugo Gatti | GK | | Argentina | Boca Juniors | 1977:89 1978:88
Roberto Mouzo | CB | | Argentina | Boca Juniors | 1977:84 1978:84
Vicente Pernía | RB | | Argentina | Boca Juniors | 1977:83 1978:83
Ernesto Mastrángelo | ST | | Argentina | Boca Juniors | 1977:84
Ever Hugo Almeida | GK | | Uruguai | Olimpia | 1979:86 1990:85
# ---------- anos 80 ----------
Waldemar Victorino | ST | | Uruguai | Nacional | 1980:87
Rodolfo Rodríguez | GK | | Uruguai | Nacional | 1980:86
Hugo de León | CB | | Uruguai | Nacional | 1980:86 1988:85
Hugo de León | CB | | Uruguai | Grêmio | 1983:89
Zico | CAM | CF | Brasil | Flamengo | 1981:97
Júnior | LB | CM | Brasil | Flamengo | 1981:91
Leandro | RB | | Brasil | Flamengo | 1981:89
Adílio | CM | CAM | Brasil | Flamengo | 1981:87
Andrade | CDM | CM | Brasil | Flamengo | 1981:87
Nunes | ST | | Brasil | Flamengo | 1981:87
Tita | RW | CAM | Brasil | Flamengo | 1981:86
Mozer | CB | | Brasil | Flamengo | 1981:85
Raul Plassmann | GK | | Brasil | Flamengo | 1981:86
Lico | LW | LM | Brasil | Flamengo | 1981:84
Fernando Morena | ST | | Uruguai | Peñarol | 1982:89
Venancio Ramos | LW | RW | Uruguai | Peñarol | 1982:84
Santiago Ostolaza | CM | CAM | Uruguai | Nacional | 1988:84
Jorge Seré | GK | | Uruguai | Nacional | 1988:84
Renato Gaúcho | RW | ST | Brasil | Grêmio | 1983:91
Mazarópi | GK | | Brasil | Grêmio | 1983:84
Tarciso | ST | RW | Brasil | Grêmio | 1983:84
Jorge Burruchaga | CAM | CM | Argentina | Independiente | 1984:88
Enzo Trossero | CB | | Argentina | Independiente | 1984:85
Ricardo Giusti | RM | CM | Argentina | Independiente | 1984:84
Claudio Marangoni | CDM | CM | Argentina | Independiente | 1984:85
Claudio Borghi | CAM | CF | Argentina | Argentinos Juniors | 1985:89
Sergio Batista | CDM | CM | Argentina | Argentinos Juniors | 1985:86
Enrique Vidallé | GK | | Argentina | Argentinos Juniors | 1985:83
Norberto Alonso | CAM | | Argentina | River Plate | 1986:90
Nery Pumpido | GK | | Argentina | River Plate | 1986:86
Oscar Ruggeri | CB | | Argentina | River Plate | 1986:88
Antonio Alzamendi | ST | RW | Uruguai | River Plate | 1986:87
Juan Gilberto Funes | ST | | Argentina | River Plate | 1986:85
Héctor Enrique | CM | | Argentina | River Plate | 1986:84
Américo Gallego | CDM | | Argentina | River Plate | 1986:84
Diego Aguirre | ST | | Uruguai | Peñarol | 1987:85
René Higuita | GK | | Colômbia | Atlético Nacional | 1989:89
Andrés Escobar | CB | | Colômbia | Atlético Nacional | 1989:87
Leonel Álvarez | CDM | | Colômbia | Atlético Nacional | 1989:85
Albeiro Usuriaga | ST | | Colômbia | Atlético Nacional | 1989:84
Luis Fernando Herrera | RB | | Colômbia | Atlético Nacional | 1989:83
# ---------- anos 90 ----------
Raúl Vicente Amarilla | ST | | Paraguai | Olimpia | 1990:86
Jaime Pizarro | CDM | CM | Chile | Colo-Colo | 1991:85
Marcelo Barticciotto | RW | | Chile | Colo-Colo | 1991:85
Daniel Morón | GK | | Argentina | Colo-Colo | 1991:84
Gabriel Mendoza | RB | | Chile | Colo-Colo | 1991:83
Raí | CAM | CF | Brasil | São Paulo | 1992:93
Zetti | GK | | Brasil | São Paulo | 1992:88 1993:88
Cafu | RB | RW RM | Brasil | São Paulo | 1992:87 1993:89
Müller | ST | LW | Brasil | São Paulo | 1992:89 1993:88
Palhinha | ST | CAM | Brasil | São Paulo | 1992:86 1993:87
Toninho Cerezo | CM | CDM | Brasil | São Paulo | 1993:87
Ronaldão | CB | | Brasil | São Paulo | 1992:84 1993:84
Antônio Carlos | CB | | Brasil | São Paulo | 1992:85
Leonardo | LB | LM CAM | Brasil | São Paulo | 1993:87
Pintado | CDM | | Brasil | São Paulo | 1992:84
José Luis Chilavert | GK | | Paraguai | Vélez Sarsfield | 1994:90
Omar Asad | ST | | Argentina | Vélez Sarsfield | 1994:84
Roberto Trotta | CB | | Argentina | Vélez Sarsfield | 1994:84
Christian Bassedas | CM | CAM | Argentina | Vélez Sarsfield | 1994:84
José Oscar Flores | ST | | Argentina | Vélez Sarsfield | 1994:84
Mário Jardel | ST | | Brasil | Grêmio | 1995:89
Paulo Nunes | LW | ST | Brasil | Grêmio | 1995:87
Paulo Nunes | LW | ST | Brasil | Palmeiras | 1999:86
Danrlei | GK | | Brasil | Grêmio | 1995:86
Francisco Arce | RB | RM | Paraguai | Grêmio | 1995:87
Francisco Arce | RB | RM | Paraguai | Palmeiras | 1999:87
Adílson Batista | CB | | Brasil | Grêmio | 1995:85
Dinho | CDM | | Brasil | Grêmio | 1995:84
Carlos Miguel | CM | CAM | Brasil | Grêmio | 1995:84
Roger | LB | | Brasil | Grêmio | 1995:83
Catalino Rivarola | CB | | Paraguai | Grêmio | 1995:83
Enzo Francescoli | CF | CAM ST | Uruguai | River Plate | 1996:92
Hernán Crespo | ST | | Argentina | River Plate | 1996:88
Ariel Ortega | RW | CAM | Argentina | River Plate | 1996:89
Marcelo Gallardo | CAM | CM | Argentina | River Plate | 1996:87
Matías Almeyda | CDM | CM | Argentina | River Plate | 1996:86
Germán Burgos | GK | | Argentina | River Plate | 1996:85
Celso Ayala | CB | | Paraguai | River Plate | 1996:85
Juan Pablo Sorín | LB | LM | Argentina | River Plate | 1996:86
Hernán Díaz | RB | | Argentina | River Plate | 1996:83
Dida | GK | | Brasil | Cruzeiro | 1997:87
Ricardinho | CM | CAM | Brasil | Cruzeiro | 1997:84
Marcelo Ramos | ST | | Brasil | Cruzeiro | 1997:85
Elivélton | LW | LM | Brasil | Cruzeiro | 1997:84
Juninho Pernambucano | CM | CAM | Brasil | Vasco | 1998:89
Luizão | ST | | Brasil | Vasco | 1998:86
Luizão | ST | | Brasil | São Paulo | 2005:86
Donizete | ST | RW | Brasil | Vasco | 1998:85
Felipe | LB | LW LM | Brasil | Vasco | 1998:86
Carlos Germano | GK | | Brasil | Vasco | 1998:85
Mauro Galvão | CB | | Brasil | Vasco | 1998:85
Pedrinho | CAM | LW | Brasil | Vasco | 1998:84
Marcos | GK | | Brasil | Palmeiras | 1999:90
Alex | CAM | | Brasil | Palmeiras | 1999:90
Zinho | CM | LM | Brasil | Palmeiras | 1999:86
César Sampaio | CDM | CM | Brasil | Palmeiras | 1999:86
Oséas | ST | | Brasil | Palmeiras | 1999:84
Evair | ST | | Brasil | Palmeiras | 1999:85
Júnior Baiano | CB | | Brasil | Palmeiras | 1999:85
Roque Júnior | CB | | Brasil | Palmeiras | 1999:85
Júnior | LB | LWB | Brasil | Palmeiras | 1999:84
# ---------- anos 2000 ----------
Juan Román Riquelme | CAM | CM | Argentina | Boca Juniors | 2000:94 2001:93 2007:95
Martín Palermo | ST | | Argentina | Boca Juniors | 2000:90 2007:87
Óscar Córdoba | GK | | Colômbia | Boca Juniors | 2000:87 2001:88
Walter Samuel | CB | | Argentina | Boca Juniors | 2000:88
Jorge Bermúdez | CB | | Colômbia | Boca Juniors | 2000:86 2001:86
Hugo Ibarra | RB | | Argentina | Boca Juniors | 2000:84 2001:84 2007:83
Sebastián Battaglia | CDM | CM | Argentina | Boca Juniors | 2000:82 2001:84 2003:85 2007:85
Marcelo Delgado | ST | LW | Argentina | Boca Juniors | 2000:86 2001:86 2003:85
Guillermo Barros Schelotto | RW | ST | Argentina | Boca Juniors | 2000:87 2001:87 2003:86
Mauricio Serna | CDM | | Colômbia | Boca Juniors | 2000:84 2001:84
Aníbal Matellán | CB | LB | Argentina | Boca Juniors | 2000:82 2001:83
Carlos Tevez | ST | CF | Argentina | Boca Juniors | 2003:91
Rolando Schiavi | CB | | Argentina | Boca Juniors | 2003:84
Roberto Abbondanzieri | GK | | Argentina | Boca Juniors | 2003:87
Clemente Rodríguez | LB | | Argentina | Boca Juniors | 2003:83
Ricardo Tavarelli | GK | | Paraguai | Olimpia | 2002:84
Julio César Cáceres | CB | | Paraguai | Olimpia | 2002:84
Sergio Órteman | CM | CAM | Uruguai | Olimpia | 2002:83
Richart Báez | ST | | Paraguai | Olimpia | 2002:83
Juan Carlos Henao | GK | | Colômbia | Once Caldas | 2004:84
Jhon Viáfara | CDM | CM | Colômbia | Once Caldas | 2004:83
Rogério Ceni | GK | | Brasil | São Paulo | 2005:91
Diego Lugano | CB | | Uruguai | São Paulo | 2005:88
Fabão | CB | | Brasil | São Paulo | 2005:84
Cicinho | RB | RWB | Brasil | São Paulo | 2005:87
Danilo | CAM | CM | Brasil | São Paulo | 2005:85
Amoroso | ST | RW | Brasil | São Paulo | 2005:88
Mineiro | CDM | CM | Brasil | São Paulo | 2005:85
Josué | CDM | | Brasil | São Paulo | 2005:84
Júnior | LB | LWB | Brasil | São Paulo | 2005:84
Fernandão | CF | CAM ST | Brasil | Internacional | 2006:90
Rafael Sóbis | ST | LW | Brasil | Internacional | 2006:87 2010:85
Iarley | ST | CAM | Brasil | Internacional | 2006:85
Clemer | GK | | Brasil | Internacional | 2006:84
Índio | CB | | Brasil | Internacional | 2006:84 2010:84
Fabiano Eller | CB | | Brasil | Internacional | 2006:84
Tinga | CM | CDM | Brasil | Internacional | 2006:85 2010:84
Jorge Wagner | LB | LM | Brasil | Internacional | 2006:84
Rodrigo Palacio | ST | RW | Argentina | Boca Juniors | 2007:86
Ever Banega | CM | CDM | Argentina | Boca Juniors | 2007:84
Mauricio Caranta | GK | | Argentina | Boca Juniors | 2007:83
José Francisco Cevallos | GK | | Equador | LDU Quito | 2008:86
Joffre Guerrón | RW | ST | Equador | LDU Quito | 2008:85
Claudio Bieler | ST | | Argentina | LDU Quito | 2008:84
Damián Manso | CAM | | Argentina | LDU Quito | 2008:85
Patricio Urrutia | CM | CDM | Equador | LDU Quito | 2008:84
Norberto Araujo | CB | | Argentina | LDU Quito | 2008:83
Juan Sebastián Verón | CM | CAM | Argentina | Estudiantes | 2009:91
Mauro Boselli | ST | | Argentina | Estudiantes | 2009:86
Leandro Desábato | CB | | Argentina | Estudiantes | 2009:84
Mariano Andújar | GK | | Argentina | Estudiantes | 2009:84
Enzo Pérez | RM | CM | Argentina | Estudiantes | 2009:84
Enzo Pérez | CM | CDM | Argentina | River Plate | 2018:86
# ---------- anos 2010 ----------
Andrés D'Alessandro | CAM | RW | Argentina | Internacional | 2010:89
Giuliano | CAM | LW | Brasil | Internacional | 2010:85
Leandro Damião | ST | | Brasil | Internacional | 2010:84
Alecsandro | ST | | Brasil | Internacional | 2010:83
Bolívar | CB | | Brasil | Internacional | 2010:84
Kléber | LB | | Brasil | Internacional | 2010:85
Sandro | CDM | | Brasil | Internacional | 2010:84
Renan | GK | | Brasil | Internacional | 2010:83
Neymar | LW | ST | Brasil | Santos | 2011:92
Paulo Henrique Ganso | CAM | | Brasil | Santos | 2011:89
Paulo Henrique Ganso | CAM | | Brasil | Fluminense | 2023:86
Elano | RM | CM | Brasil | Santos | 2011:85
Arouca | CDM | CM | Brasil | Santos | 2011:85
Rafael Cabral | GK | | Brasil | Santos | 2011:84
Edu Dracena | CB | | Brasil | Santos | 2011:84
Durval | CB | | Brasil | Santos | 2011:83
Danilo | RB | CB | Brasil | Santos | 2011:84
Danilo | CB | RB | Brasil | Flamengo | 2025:85
Léo | LB | | Brasil | Santos | 2011:83
Cássio | GK | | Brasil | Corinthians | 2012:88
Emerson Sheik | ST | LW | Brasil | Corinthians | 2012:87
Paulinho | CM | CDM | Brasil | Corinthians | 2012:88
Ralf | CDM | | Brasil | Corinthians | 2012:85
Danilo | CAM | CM | Brasil | Corinthians | 2012:85
Chicão | CB | | Brasil | Corinthians | 2012:84
Leandro Castán | CB | | Brasil | Corinthians | 2012:85
Fábio Santos | LB | | Brasil | Corinthians | 2012:84
Alessandro | RB | | Brasil | Corinthians | 2012:83
Jorge Henrique | LW | RW | Brasil | Corinthians | 2012:83
Ronaldinho | CAM | LW | Brasil | Atlético-MG | 2013:93
Victor | GK | | Brasil | Atlético-MG | 2013:88
Diego Tardelli | ST | LW | Brasil | Atlético-MG | 2013:86
Jô | ST | | Brasil | Atlético-MG | 2013:86
Bernard | LW | RW | Brasil | Atlético-MG | 2013:86
Réver | CB | | Brasil | Atlético-MG | 2013:85
Leonardo Silva | CB | | Brasil | Atlético-MG | 2013:84
Marcos Rocha | RB | | Brasil | Atlético-MG | 2013:84
Marcos Rocha | RB | | Brasil | Palmeiras | 2020:83 2021:83
Pierre | CDM | | Brasil | Atlético-MG | 2013:83
Néstor Ortigoza | CM | CDM | Paraguai | San Lorenzo | 2014:84
Leandro Romagnoli | CAM | | Argentina | San Lorenzo | 2014:84
Sebastián Torrico | GK | | Argentina | San Lorenzo | 2014:83
Juan Mercier | CDM | | Argentina | San Lorenzo | 2014:83
Marcelo Barovero | GK | | Argentina | River Plate | 2015:86
Carlos Sánchez | RM | CM | Uruguai | River Plate | 2015:86
Leonardo Ponzio | CDM | | Argentina | River Plate | 2015:85 2018:84
Lucas Alario | ST | | Argentina | River Plate | 2015:85
Rodrigo Mora | ST | CF | Uruguai | River Plate | 2015:85
Teófilo Gutiérrez | ST | | Colômbia | River Plate | 2015:85
Ramiro Funes Mori | CB | | Argentina | River Plate | 2015:84
Matías Kranevitter | CDM | | Argentina | River Plate | 2015:84
Leonel Vangioni | LB | | Argentina | River Plate | 2015:83
Gabriel Mercado | RB | CB | Argentina | River Plate | 2015:83
Franco Armani | GK | | Argentina | Atlético Nacional | 2016:85
Franco Armani | GK | | Argentina | River Plate | 2018:88
Marlos Moreno | LW | RW | Colômbia | Atlético Nacional | 2016:84
Miguel Borja | ST | | Colômbia | Atlético Nacional | 2016:86
Macnelly Torres | CAM | | Colômbia | Atlético Nacional | 2016:84
Davinson Sánchez | CB | | Colômbia | Atlético Nacional | 2016:84
Orlando Berrío | RW | | Colômbia | Atlético Nacional | 2016:83
Luan | CAM | CF | Brasil | Grêmio | 2017:89
Arthur | CM | | Brasil | Grêmio | 2017:87
Pedro Geromel | CB | | Brasil | Grêmio | 2017:87
Walter Kannemann | CB | | Argentina | Grêmio | 2017:85
Marcelo Grohe | GK | | Brasil | Grêmio | 2017:86
Fernandinho | LW | RW | Brasil | Grêmio | 2017:84
Lucas Barrios | ST | | Paraguai | Grêmio | 2017:84
Everton | LW | | Brasil | Grêmio | 2017:84
Bruno Cortez | LB | | Brasil | Grêmio | 2017:83
Gonzalo Martínez | CAM | LW | Argentina | River Plate | 2018:89
Lucas Pratto | ST | | Argentina | River Plate | 2018:86
Juan Fernando Quintero | CAM | RW | Colômbia | River Plate | 2018:87
Exequiel Palacios | CM | | Argentina | River Plate | 2018:84
Ignacio Fernández | CM | CAM | Argentina | River Plate | 2018:84
Rafael Santos Borré | ST | | Colômbia | River Plate | 2018:84
Javier Pinola | CB | | Argentina | River Plate | 2018:84
Gonzalo Montiel | RB | | Argentina | River Plate | 2018:83
Milton Casco | LB | | Argentina | River Plate | 2018:83
Gabriel Barbosa | ST | RW | Brasil | Flamengo | 2019:91 2022:87
Bruno Henrique | LW | ST | Brasil | Flamengo | 2019:90 2025:84
Giorgian de Arrascaeta | CAM | LW | Uruguai | Flamengo | 2019:89 2022:89 2025:91
Everton Ribeiro | RW | CAM | Brasil | Flamengo | 2019:88 2022:85
Gerson | CM | CDM | Brasil | Flamengo | 2019:87
Filipe Luís | LB | | Brasil | Flamengo | 2019:87 2022:85
Rafinha | RB | | Brasil | Flamengo | 2019:85
Rodrigo Caio | CB | | Brasil | Flamengo | 2019:85
Pablo Marí | CB | | Espanha | Flamengo | 2019:84
Diego Alves | GK | | Brasil | Flamengo | 2019:86
Willian Arão | CDM | CB | Brasil | Flamengo | 2019:84
# ---------- anos 2020 ----------
Weverton | GK | | Brasil | Palmeiras | 2020:87 2021:88
Gustavo Gómez | CB | | Paraguai | Palmeiras | 2020:87 2021:88
Raphael Veiga | CAM | CM | Brasil | Palmeiras | 2020:85 2021:87
Rony | RW | ST | Brasil | Palmeiras | 2020:85 2021:85
Dudu | LW | RW | Brasil | Palmeiras | 2021:86
Danilo | CDM | CM | Brasil | Palmeiras | 2020:84 2021:85
Zé Rafael | CM | CDM | Brasil | Palmeiras | 2020:84 2021:84
Gabriel Menino | CM | RB | Brasil | Palmeiras | 2020:83
Breno Lopes | ST | LW | Brasil | Palmeiras | 2020:82
Luiz Adriano | ST | | Brasil | Palmeiras | 2020:84
Matías Viña | LB | | Uruguai | Palmeiras | 2020:83
Gustavo Scarpa | LM | CAM | Brasil | Palmeiras | 2021:84
Deyverson | ST | | Brasil | Palmeiras | 2021:82
Pedro | ST | | Brasil | Flamengo | 2022:89 2025:86
João Gomes | CDM | CM | Brasil | Flamengo | 2022:85
Santos | GK | | Brasil | Flamengo | 2022:84
David Luiz | CB | | Brasil | Flamengo | 2022:85
Léo Pereira | CB | | Brasil | Flamengo | 2022:83 2025:85
Rodinei | RB | | Brasil | Flamengo | 2022:83
Thiago Maia | CDM | | Brasil | Flamengo | 2022:83
Germán Cano | ST | | Argentina | Fluminense | 2023:88
Fábio | GK | | Brasil | Fluminense | 2023:86
John Kennedy | ST | | Brasil | Fluminense | 2023:84
André | CDM | | Brasil | Fluminense | 2023:86
Marcelo | LB | LM | Brasil | Fluminense | 2023:86
Jhon Arias | RW | LW | Colômbia | Fluminense | 2023:87
Keno | LW | | Brasil | Fluminense | 2023:83
Nino | CB | | Brasil | Fluminense | 2023:85
Felipe Melo | CB | CDM | Brasil | Fluminense | 2023:84
Samuel Xavier | RB | | Brasil | Fluminense | 2023:83
Matheus Martinelli | CM | | Brasil | Fluminense | 2023:83
Luiz Henrique | RW | LW | Brasil | Botafogo | 2024:89
Thiago Almada | CAM | CM | Argentina | Botafogo | 2024:88
Igor Jesus | ST | | Brasil | Botafogo | 2024:86
John | GK | | Brasil | Botafogo | 2024:85
Alexander Barboza | CB | | Argentina | Botafogo | 2024:85
Gregore | CDM | | Brasil | Botafogo | 2024:85
Marlon Freitas | CM | CDM | Brasil | Botafogo | 2024:85
Jefferson Savarino | RW | CAM | Venezuela | Botafogo | 2024:85
Alex Telles | LB | | Brasil | Botafogo | 2024:84
Vitinho | RB | | Brasil | Botafogo | 2024:83
Júnior Santos | ST | LW | Brasil | Botafogo | 2024:84
Agustín Rossi | GK | | Argentina | Flamengo | 2025:87
Guillermo Varela | RB | | Uruguai | Flamengo | 2025:84
Léo Ortiz | CB | CDM | Brasil | Flamengo | 2025:85
Alex Sandro | LB | | Brasil | Flamengo | 2025:84
Erick Pulgar | CDM | | Chile | Flamengo | 2025:84
Jorginho | CM | CDM | Itália | Flamengo | 2025:85
Nicolás de la Cruz | CM | CAM | Uruguai | Flamengo | 2025:85
Jorge Carrascal | CAM | | Colômbia | Flamengo | 2025:84
Samuel Lino | LW | | Brasil | Flamengo | 2025:84
'''
