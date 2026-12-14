"use strict";
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ColorCatalog = factory();
})(typeof self !== "undefined" ? self : this, function () {
  const pigments = [
    { id: "vermelho", name: "Vermelho", hex: "#D62828" },
    { id: "azul", name: "Azul", hex: "#1D4ED8" },
    { id: "amarelo", name: "Amarelo", hex: "#F5C518" },
    { id: "verde", name: "Verde", hex: "#1E9E5A" },
    { id: "magenta", name: "Magenta", hex: "#D6336C" },
    { id: "ciano", name: "Ciano", hex: "#12A5B4" },
    { id: "branco", name: "Branco", hex: "#FFFFFF" },
    { id: "preto", name: "Preto", hex: "#1A1A1A" },
  ];

  const swatches = [
    { name: "Água Pálida", hex: "#95C1C4", category: "Pastéis" },
    { name: "Rosa Algodão", hex: "#F4C6D8", category: "Pastéis" },
    { name: "Lavanda Suave", hex: "#C9BEE8", category: "Pastéis" },
    { name: "Menta Clara", hex: "#B8E3C8", category: "Pastéis" },
    { name: "Pêssego", hex: "#F7C59F", category: "Pastéis" },
    { name: "Céu de Manhã", hex: "#A8CDE8", category: "Pastéis" },
    { name: "Manteiga", hex: "#F6E3A1", category: "Pastéis" },
    { name: "Lilás Névoa", hex: "#D8C7E7", category: "Pastéis" },
    { name: "Verde Floresta", hex: "#2D5A3D", category: "Natureza" },
    { name: "Musgo", hex: "#6B7F4E", category: "Natureza" },
    { name: "Mar Profundo", hex: "#14506B", category: "Natureza" },
    { name: "Areia da Praia", hex: "#E3CFA3", category: "Natureza" },
    { name: "Céu de Tempestade", hex: "#4A5D75", category: "Natureza" },
    { name: "Folha Nova", hex: "#7FB069", category: "Natureza" },
    { name: "Pôr do Sol", hex: "#E76F51", category: "Natureza" },
    { name: "Rio Turquesa", hex: "#2A9D8F", category: "Natureza" },
    { name: "Terracota", hex: "#C1663E", category: "Terra" },
    { name: "Chocolate", hex: "#5C3A21", category: "Terra" },
    { name: "Ocre", hex: "#C98A2B", category: "Terra" },
    { name: "Argila", hex: "#A9714B", category: "Terra" },
    { name: "Café", hex: "#3B2A20", category: "Terra" },
    { name: "Mostarda", hex: "#D9A404", category: "Terra" },
    { name: "Tijolo", hex: "#9E3B2E", category: "Terra" },
    { name: "Oliva", hex: "#80804A", category: "Terra" },
    { name: "Violeta Elétrico", hex: "#7B4FA6", category: "Vibrantes" },
    { name: "Rosa Choque", hex: "#C94F7C", category: "Vibrantes" },
    { name: "Laranja Vivo", hex: "#E46B21", category: "Vibrantes" },
    { name: "Azul Royal", hex: "#304CD0", category: "Vibrantes" },
    { name: "Verde Limão", hex: "#8FAE3C", category: "Vibrantes" },
    { name: "Vermelho Carmim", hex: "#C1273F", category: "Vibrantes" },
    { name: "Turquesa Neon", hex: "#14919B", category: "Vibrantes" },
    { name: "Amarelo Ouro", hex: "#E8B10E", category: "Vibrantes" },
    { name: "Grafite", hex: "#3A3F44", category: "Neutros" },
    { name: "Cinza Pedra", hex: "#8A8D8F", category: "Neutros" },
    { name: "Marfim", hex: "#F1EAD8", category: "Neutros" },
    { name: "Azul Marinho", hex: "#1F2A44", category: "Neutros" },
    { name: "Bege Linho", hex: "#D9C7A7", category: "Neutros" },
    { name: "Preto Suave", hex: "#232323", category: "Neutros" },
    { name: "Cinza Azulado", hex: "#6E7B8B", category: "Neutros" },
    { name: "Branco Gelo", hex: "#EDF2F4", category: "Neutros" },
  ];

  return { pigments, swatches };
});
