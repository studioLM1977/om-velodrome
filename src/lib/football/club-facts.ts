import type { ClubInfo } from "./types";

export const clubFacts: Omit<ClubInfo, "team" | "coach" | "seasonSnapshot"> = {
    founded: 1899,
    country: "France",
    city: "Marseille",
    motto: "Droit au But",
    stadium: {
      name: "CEPAC Vélodrome",
      capacity: 67394,
      address: "3 Boulevard Michelet, 13008 Marseille",
      surface: "Pelouse hybride",
    },
    colors: "Blanc & Bleu Azur",
    trophies: [
      {
        id: "ucl",
        title: "Ligue des Champions",
        count: 1,
        category: "europe",
        highlight: true,
        years: ["1993"],
      },
      {
        id: "ligue1",
        title: "Championnat de France",
        count: 9,
        category: "national",
        years: ["1937", "1948", "1971", "1972", "1989", "1990", "1991", "1992", "2010"],
      },
      {
        id: "cdf",
        title: "Coupe de France",
        count: 10,
        category: "cup",
        years: ["1924", "1926", "1927", "1935", "1938", "1943", "1969", "1972", "1976", "1989"],
      },
      {
        id: "cdl",
        title: "Coupe de la Ligue",
        count: 3,
        category: "cup",
        years: ["2010", "2011", "2012"],
      },
      {
        id: "tdc",
        title: "Trophée des Champions",
        count: 3,
        category: "national",
        years: ["1971", "2010", "2011"],
      },
      {
        id: "intertoto",
        title: "Coupe Intertoto",
        count: 1,
        category: "europe",
        years: ["2005"],
      },
    ],
};
