import { spawn } from "child_process";

// =====================================================================
// Executa o programa alocacao-horarios.ts e "digita" no menu, de forma
// automática, todo o cadastro (opções 1 e 3) e as consultas (2, 4, 5, 6, 7, 8)
// do Grafo 1 ou do Grafo 2.
//
// Uso:
//   npx tsx automatizar-grafos.ts 1            -> roda o Grafo 1 direto
//   npx tsx automatizar-grafos.ts 2            -> roda o Grafo 2 direto
//   npx tsx automatizar-grafos.ts 1 --passo    -> pausa (Enter) antes de cada
//                                                 consulta, para tirar os prints
// =====================================================================

const PROGRAMA = "alocacao-horarios.ts";
const PAUSA = "__PAUSA__";

type Cenario = {
    nome: string;
    disciplinas: string[];
    conflitos: [string, string][];
    extras: string[]; // passos extras executados depois da análise padrão
};

const cenarios: Record<string, Cenario> = {
    "1": {
        nome: "Grafo 1: disciplinas de um curso",
        disciplinas: ["Algoritmos", "Calculo", "Fisica", "BancoDeDados", "Redes", "SistemasOperacionais", "Estatistica", "EngSoftware"],
        conflitos: [
            ["Algoritmos", "Calculo"],
            ["Algoritmos", "BancoDeDados"],
            ["Algoritmos", "EngSoftware"],
            ["Calculo", "Fisica"],
            ["Calculo", "Estatistica"],
            ["Fisica", "Estatistica"],
            ["BancoDeDados", "EngSoftware"],
            ["Redes", "SistemasOperacionais"],
            ["Redes", "BancoDeDados"],
            ["SistemasOperacionais", "Algoritmos"],
        ],
        // Repete a coloração com ordem por grau decrescente e analisa de novo
        extras: [PAUSA, "6", "2", PAUSA, "8"],
    },
    "2": {
        nome: "Grafo 2: grafo coroa",
        disciplinas: ["A1", "B1", "A2", "B2", "A3", "B3", "A4", "B4"],
        conflitos: (() => {
            // Ai conflita com Bj para todo i != j
            const pares: [string, string][] = [];
            for (let i = 1; i <= 4; i++) {
                for (let j = 1; j <= 4; j++) {
                    if (i !== j) pares.push([`A${i}`, `B${j}`]);
                }
            }
            return pares;
        })(),
        extras: [PAUSA, "6", "2", PAUSA, "8"],
    },
};

// Monta a sequência de entradas que seriam digitadas pelo usuário
function montarEntradas(c: Cenario): string[] {
    const entradas: string[] = [];

    // Cadastro das disciplinas (opção 1)
    for (const d of c.disciplinas) {
        entradas.push("1", d);
    }

    // Cadastro dos conflitos (opção 3)
    c.conflitos.forEach(([a, b], i) => {
        entradas.push("3", `c${i + 1}`, `${a},${b}`);
    });

    // Consultas: listagens, adjacência, coloração, tabela e análise
    entradas.push(PAUSA, "2");
    entradas.push(PAUSA, "4");
    entradas.push(PAUSA, "5");
    entradas.push(PAUSA, "6", "1"); // coloração na ordem de cadastro
    entradas.push(PAUSA, "7");
    entradas.push(PAUSA, "8");

    entradas.push(...c.extras);

    entradas.push(PAUSA, "0");
    return entradas;
}

function esperarEnter(): Promise<void> {
    return new Promise((resolve) => {
        process.stdout.write("\n[PAUSA] Tire o print e pressione Enter para continuar...");
        process.stdin.resume();
        process.stdin.once("data", () => {
            process.stdin.pause();
            resolve();
        });
    });
}

function main() {
    const escolha = process.argv[2];
    const passo = process.argv.includes("--passo");

    const cenario = cenarios[escolha];
    if (!cenario) {
        console.log("Uso: npx tsx automatizar-grafos.ts <1|2> [--passo]");
        process.exit(1);
    }

    console.log(`>>> Executando automaticamente: ${cenario.nome}\n`);

    const fila = montarEntradas(cenario);

    const filho = spawn(`npx tsx ${PROGRAMA}`, {
        shell: true,
        stdio: ["pipe", "pipe", "inherit"],
    });

    let ocupado = false;
    let cauda = "";

    // Sempre que o programa termina de imprimir um prompt (texto terminado em ": "),
    // envia a próxima entrada da fila e a exibe na tela como se tivesse sido digitada.
    filho.stdout.on("data", async (chunk: Buffer) => {
        const texto = chunk.toString();
        process.stdout.write(texto);

        cauda = (cauda + texto).slice(-10);
        if (!cauda.endsWith(": ") || ocupado) {
            return;
        }

        ocupado = true;

        let proxima = fila.shift();
        while (proxima === PAUSA) {
            if (passo) {
                await esperarEnter();
            }
            proxima = fila.shift();
        }

        if (proxima !== undefined) {
            await new Promise((r) => setTimeout(r, 40));
            process.stdout.write(proxima + "\n"); // eco da "digitação"
            cauda = "";
            filho.stdin.write(proxima + "\n");
        }

        ocupado = false;
    });

    filho.on("close", () => {
        console.log("\n>>> Execução automática finalizada.");
        process.exit(0);
    });
}

main();