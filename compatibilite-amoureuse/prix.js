"use strict";
/* Le prix et le bouton de commande n'apparaissent qu'une fois le pays choisi.
   Les prix sont dans _data/livret.yml, blocs « offre ». */
(() => {
  const radios = [...document.querySelectorAll(".tarif input")];
  function choisir(i){
    for (const r of radios) if (r.value === i){
      const bloc = r.closest(".tarif"), bouton = bloc.querySelector(".commander");
      r.checked = true; bloc.querySelector(".prix").textContent = r.dataset.montant;
      bouton.href = r.dataset.lien; bouton.hidden = false;
    }
  }
  for (const r of radios) r.addEventListener("change", () => {
    choisir(r.value);
    try { sessionStorage.setItem("pays", r.value); } catch {} // garde le choix d'une page à l'autre
  });
  let garde = null;
  try { garde = sessionStorage.getItem("pays"); } catch {}
  // Le navigateur peut aussi rétablir un choix en revenant en arrière.
  garde ??= radios.find(r => r.checked)?.value;
  if (garde != null) choisir(garde);
})();
