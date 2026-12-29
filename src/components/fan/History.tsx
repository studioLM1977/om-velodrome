"use client";

import { useState } from "react";
import { Star } from "lucide-react";

const moments = [
  ["1972","Le premier doublé","OM 2 – 1 Bastia","4 juin · Parc des Princes, Paris","Josip Skoblar et Didier Couécou marquent en finale de Coupe de France. Champion de France la même saison, Marseille signe son premier doublé."],
  ["1993","À jamais les premiers","OM 1 – 0 AC Milan","26 mai · Munich","À la 43ᵉ minute, Basile Boli reprend de la tête un corner d’Abedi Pelé. Fabien Barthez garde sa cage inviolée. Didier Deschamps soulève la première Ligue des champions remportée par un club français."],
  ["2010","Le retour au sommet","OM 3 – 1 Rennes","5 mai · Vélodrome","Gabriel Heinze, Mamadou Niang et Lucho González inscrivent les trois buts du sacre. Après la Coupe de la Ligue, Didier Deschamps ramène le titre de champion à Marseille, cette fois comme entraîneur."],
  ["2018","La remontée face à Leipzig","OM 5 – 2 Leipzig","12 avril · Vélodrome","Battu 1–0 à l’aller, l’OM concède un but dès la deuxième minute. Dimitri Payet signe le quatrième but de l’extérieur du pied et Hiroki Sakai clôt la soirée. Marseille rejoint les demi-finales de Ligue Europa."],
] as const;

export function History() {
  const [moment, setMoment] = useState<(typeof moments)[number]>(moments[1]);
  return (
    <section className="fixture rounded-2xl p-5 text-white sm:p-8">
      <h2 className="sport flex items-center gap-2 text-2xl"><Star size={18} fill="currentColor" className="text-amber-300" /> Les grandes soirées de l’OM</h2>
      <div className="my-5 flex flex-wrap gap-2">
        {moments.map(m => <button key={m[0]} aria-pressed={moment === m} onClick={() => setMoment(m)}
          className="min-h-11 rounded-xl border border-white/20 bg-slate-950/65 px-3 text-sm font-bold aria-pressed:bg-amber-200 aria-pressed:text-slate-950">
          {m[0]}
        </button>)}
      </div>
      <div key={moment[0]} aria-live="polite" className="max-w-2xl rounded-xl bg-[#031227d9] p-5">
        <p className="text-xs font-semibold tracking-widest text-amber-200 uppercase">{moment[1]}</p>
        <h3 className="sport my-2 text-4xl sm:text-5xl">{moment[2]}</h3>
        <p className="text-sm text-sky-200">{moment[3]} · {moment[0]}</p>
        <p className="mt-4 text-sm leading-relaxed text-slate-100">{moment[4]}</p>
      </div>
    </section>
  );
}
