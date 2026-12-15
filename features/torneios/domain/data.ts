function doisDigitos(valor: number) {
  return String(valor).padStart(2, "0");
}

export function parseDataTorneio(valor: string): Date {
  return new Date(`${valor}T00:00:00`);
}

export function formatDataInput(data: Date): string {
  return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
}

export function dataNoPassado(data: Date, agora = new Date()): boolean {
  const hoje = new Date(agora);
  hoje.setHours(0, 0, 0, 0);
  return data < hoje;
}

export function formatDataExtenso(data: Date): string {
  return data.toLocaleDateString("pt-BR", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}
