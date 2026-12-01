import readline from "readline";

// Classe que servirá como vértice do grafo
class Disciplina {
    constructor(public id: string) { }
}

// Classe que servirá como aresta do grafo (conflito entre duas disciplinas com alunos em comum)
class Conflito {
    constructor(
        public id: string,
        public disciplinas: Disciplina[],
    ) { }
}

// Variáveis globais
const disciplinas: Disciplina[] = [];
const conflitos: Conflito[] = [];

// Resultado da última coloração: disciplina -> cor (1, 2, 3...). null = ainda não colorido / desatualizado
let cores: Map<Disciplina, number> | null = null;

// Métodos auxiliares para entrada de dados
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
});

function pergunta(texto: string): Promise<string> {
    return new Promise((resolve) => {
        rl.question(texto, resolve);
    });
}

// =============== Lógica do programa ===============
// Método para coordenar ações escolhidas pelo usuário no menu principal
async function main() {
    let opcao: string;

    do {
        console.log("\n==============================");
        console.log("  ALOCAÇÃO DE HORÁRIOS (GRAFOS)");
        console.log("==============================");
        console.log("1 - Cadastrar disciplina");
        console.log("2 - Listar disciplinas");
        console.log("3 - Cadastrar conflito");
        console.log("4 - Listar conflitos");
        console.log("5 - Gerar lista de adjacência");
        console.log("6 - Colorir grafo (coloração sequencial gulosa)");
        console.log("7 - Ver tabela de horários");
        console.log("8 - Analisar resultado (vértices, arestas, verificação)");
        console.log("9 - Carregar grafo de exemplo (para testes)");
        console.log("0 - Sair");
        console.log("==============================");

        opcao = await pergunta("Escolha uma opção: ");

        switch (opcao) {
            case "1":
                await cadastrarDisciplina();
                break;

            case "2":
                await listarDisciplinas();
                break;

            case "3":
                await cadastrarConflito();
                break;

            case "4":
                await listarConflitos();
                break;

            case "5":
                await listarAdjacencia();
                break;

            case "6":
                await colorirGrafo();
                break;

            case "7":
                await mostrarTabelaHorarios();
                break;

            case "8":
                await analisarResultado();
                break;

            case "9":
                await carregarExemplo();
                break;

            case "0":
                console.log("Encerrando...");
                rl.close();
                break;

            default:
                console.log("ERRO: Opção inválida.");
        }
    } while (opcao !== "0");
}

// Cadastra uma nova disciplina (vértice)
async function cadastrarDisciplina() {
    console.log("\n=== CADASTRO DE DISCIPLINA ===");

    const id = (await pergunta("Digite o ID (nome) da disciplina: ")).trim();

    if (id === "") {
        console.log("ERRO: O ID não pode ser vazio.");
        return;
    }

    if (disciplinas.some((d) => d.id === id)) {
        console.log("ERRO: Já existe uma disciplina com esse ID.");
        return;
    }

    disciplinas.push(new Disciplina(id));
    cores = null; // coloração anterior ficou desatualizada

    console.log(`Disciplina "${id}" cadastrada com sucesso!`);
}

// Lista as disciplinas cadastradas
async function listarDisciplinas() {
    console.log("\n=== DISCIPLINAS CADASTRADAS ===");

    if (disciplinas.length === 0) {
        console.log("Nenhuma disciplina cadastrada.");
        return;
    }

    disciplinas.forEach((disciplina) => {
        console.log(`- ${disciplina.id}`);
    });
}

// Cadastra um novo conflito (aresta) com validações das disciplinas
async function cadastrarConflito() {
    console.log("\n=== CADASTRO DE CONFLITO ===");

    const id = (await pergunta("Digite o ID (nome) do conflito: ")).trim();

    if (id === "") {
        console.log("ERRO: O ID não pode ser vazio.");
        return;
    }

    if (conflitos.some((c) => c.id === id)) {
        console.log("ERRO: Já existe um conflito com esse ID.");
        return;
    }

    const disciplinaIds = (
        await pergunta(
            "Digite o ID das duas disciplinas em conflito, separados por vírgula (ex: disciplina1,disciplina2): ",
        )
    )
        .split(",")
        .map((d) => d.trim())
        .filter((d) => d !== "");

    const naoEncontradas = disciplinaIds.filter(
        (did) => !disciplinas.some((d) => d.id === did),
    );
    if (naoEncontradas.length > 0) {
        console.log(`ERRO: Disciplinas não encontradas: ${naoEncontradas.join(", ")}`);
        return;
    }

    if (disciplinaIds.length !== 2) {
        console.log(
            `ERRO: Todo conflito deve envolver exatamente duas disciplinas. Você informou ${disciplinaIds.length}.`,
        );
        return;
    }

    if (disciplinaIds[0] === disciplinaIds[1]) {
        console.log("ERRO: Uma disciplina não pode ter conflito com ela mesma.");
        return;
    }

    const [idA, idB] = disciplinaIds;
    const jaExiste = conflitos.some((c) => {
        const [a, b] = c.disciplinas;
        return (a.id === idA && b.id === idB) || (a.id === idB && b.id === idA);
    });
    if (jaExiste) {
        console.log("ERRO: Já existe um conflito entre essas duas disciplinas.");
        return;
    }

    const disciplinasEncontradas = disciplinaIds.map(
        (did) => disciplinas.find((d) => d.id === did)!,
    );

    conflitos.push(new Conflito(id, disciplinasEncontradas));
    cores = null; // coloração anterior ficou desatualizada

    console.log(`Conflito "${id}" cadastrado com sucesso!`);
}

// Lista os conflitos cadastrados
async function listarConflitos() {
    console.log("\n=== CONFLITOS CADASTRADOS ===");

    if (conflitos.length === 0) {
        console.log("Nenhum conflito cadastrado.");
        return;
    }

    conflitos.forEach((conflito) => {
        const nomes = conflito.disciplinas.map((d) => d.id).join(", ");
        console.log(`- ${conflito.id} - Disciplinas: ${nomes}`);
    });
}

// Monta a lista de adjacência: disciplina -> vizinhas
function montarAdjacencia(): Map<Disciplina, Disciplina[]> {
    const adjacencia = new Map<Disciplina, Disciplina[]>();

    disciplinas.forEach((disciplina) => adjacencia.set(disciplina, []));

    conflitos.forEach((conflito) => {
        const [a, b] = conflito.disciplinas;

        // Grafo não direcionado: registra a ligação nos dois sentidos
        adjacencia.get(a)!.push(b);
        adjacencia.get(b)!.push(a);
    });

    return adjacencia;
}

// Lista as disciplinas e conflitos por lista de adjacência
async function listarAdjacencia() {
    console.log("\n=== LISTA DE ADJACÊNCIA ===");

    if (disciplinas.length === 0) {
        console.log("Nenhuma disciplina cadastrada.");
        return;
    }

    const adjacencia = montarAdjacencia();

    adjacencia.forEach((vizinhas, disciplina) => {
        if (vizinhas.length === 0) {
            console.log(`${disciplina.id} -> (sem conflitos)`);
            return;
        }

        console.log(`${disciplina.id} -> ${vizinhas.map((v) => v.id).join(" -> ")}`);
    });
}

// Implementação do algoritmo guloso de coloração sequencial
async function colorirGrafo() {
    console.log("\n=== COLORAÇÃO SEQUENCIAL GULOSA ===");

    if (disciplinas.length === 0) {
        console.log("Nenhuma disciplina cadastrada.");
        return;
    }

    console.log("Ordem de processamento dos vértices:");
    console.log("1 - Ordem de cadastro");
    console.log("2 - Grau decrescente (Welsh-Powell)");
    const ordemEscolhida = (await pergunta("Escolha (padrão 1): ")).trim();

    const adjacencia = montarAdjacencia();

    // Define a ordem em que os vértices serão coloridos
    let ordem: Disciplina[] = [...disciplinas];

    if (ordemEscolhida === "2") {
        ordem.sort((a, b) => adjacencia.get(b)!.length - adjacencia.get(a)!.length);
    }

    const resultado = new Map<Disciplina, number>();

    for (const atual of ordem) {
        // Coleta as cores já usadas pelos vizinhos
        const coresVizinhos = new Set<number>();

        for (const vizinha of adjacencia.get(atual)!) {
            const corVizinha = resultado.get(vizinha);
            if (corVizinha !== undefined) {
                coresVizinhos.add(corVizinha);
            }
        }

        // Escolhe a menor cor ainda não usada pelos vizinhos
        let cor = 1;
        while (coresVizinhos.has(cor)) {
            cor++;
        }

        resultado.set(atual, cor);
    }

    cores = resultado;

    console.log(`\nOrdem utilizada: ${ordem.map((d) => d.id).join(", ")}`);
    console.log("\nCor atribuída a cada disciplina:");

    // Imprime na ordem de cadastro para facilitar a leitura
    for (const disciplina of disciplinas) {
        console.log(`${disciplina.id}: cor ${resultado.get(disciplina)}`);
    }

    console.log(`\nQuantidade total de cores utilizadas: ${contarCores(resultado)}`);
}

// Conta quantas cores distintas foram usadas
function contarCores(mapa: Map<Disciplina, number>): number {
    return new Set(mapa.values()).size;
}

// Associa cada cor a um horário e mostra as disciplinas de cada um
async function mostrarTabelaHorarios() {
    console.log("\n=== TABELA DE HORÁRIOS ===");

    if (cores === null) {
        console.log("ERRO: Execute primeiro a coloração do grafo (opção 6).");
        return;
    }

    const total = contarCores(cores);

    for (let cor = 1; cor <= total; cor++) {
        const doHorario = disciplinas
            .filter((d) => cores!.get(d) === cor)
            .map((d) => d.id);

        console.log(`Horário ${cor} (cor ${cor}): ${doHorario.join(", ")}`);
    }
}

// Verifica se há conflitos na alocação: retorna as arestas cujas pontas têm a mesma cor
function verificarConflitos(): Conflito[] {
    return conflitos.filter((conflito) => {
        const [a, b] = conflito.disciplinas;
        return cores!.get(a) === cores!.get(b);
    });
}

// Mostra os dados exigidos na análise dos resultados
async function analisarResultado() {
    console.log("\n=== ANÁLISE DO RESULTADO ===");

    if (cores === null) {
        console.log("ERRO: Execute primeiro a coloração do grafo (opção 6).");
        return;
    }

    const adjacencia = montarAdjacencia();
    let grauMaximo = 0;
    adjacencia.forEach((vizinhas) => {
        grauMaximo = Math.max(grauMaximo, vizinhas.length);
    });

    const totalCores = contarCores(cores);

    console.log(`Quantidade de vértices (disciplinas): ${disciplinas.length}`);
    console.log(`Quantidade de arestas (conflitos): ${conflitos.length}`);

    console.log("Coloração obtida:");
    for (const disciplina of disciplinas) {
        console.log(`  ${disciplina.id}: cor ${cores.get(disciplina)}`);
    }

    console.log(`Quantidade de horários utilizados: ${totalCores}`);

    const violacoes = verificarConflitos();
    if (violacoes.length === 0) {
        console.log("Verificação de conflitos: OK - nenhuma disciplina conflitante no mesmo horário.");
    } else {
        console.log("Verificação de conflitos: FALHOU. Conflitos violados:");
        violacoes.forEach((v) => {
            console.log(`  ${v.id}: ${v.disciplinas.map((d) => d.id).join(" - ")}`);
        });
    }

    console.log("\nBreve análise:");
    console.log(`- Grau máximo do grafo (Δ): ${grauMaximo}. O guloso garante no máximo Δ+1 = ${grauMaximo + 1} cores.`);
    console.log(`- Cores usadas: ${totalCores}.`);
    console.log("- O algoritmo guloso não garante o número cromático mínimo: o resultado depende da ordem dos vértices.");
}

// Carrega grafos de exemplo (substitui os dados atuais) para facilitar os testes do relatório
async function carregarExemplo() {
    console.log("\n=== CARREGAR GRAFO DE EXEMPLO ===");
    console.log("1 - Grafo 1: disciplinas de um curso (8 vértices)");
    console.log("2 - Grafo 2: grafo coroa (8 vértices, guloso usa mais cores que o necessário)");

    const escolha = (await pergunta("Escolha: ")).trim();

    let nomes: string[];
    let pares: [string, string][];

    if (escolha === "1") {
        nomes = ["Algoritmos", "Calculo", "Fisica", "BancoDeDados", "Redes", "SistemasOperacionais", "Estatistica", "EngSoftware"];
        pares = [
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
        ];
    } else if (escolha === "2") {
        // Grafo coroa: ai conflita com bj para todo i != j. Número cromático = 2.
        // Na ordem a1,b1,a2,b2,... o guloso usa 4 cores.
        nomes = ["A1", "B1", "A2", "B2", "A3", "B3", "A4", "B4"];
        pares = [];
        for (let i = 1; i <= 4; i++) {
            for (let j = 1; j <= 4; j++) {
                if (i !== j) {
                    pares.push([`A${i}`, `B${j}`]);
                }
            }
        }
    } else {
        console.log("ERRO: Opção inválida.");
        return;
    }

    disciplinas.length = 0;
    conflitos.length = 0;
    cores = null;

    nomes.forEach((nome) => disciplinas.push(new Disciplina(nome)));

    pares.forEach(([a, b], indice) => {
        const da = disciplinas.find((d) => d.id === a)!;
        const db = disciplinas.find((d) => d.id === b)!;
        conflitos.push(new Conflito(`c${indice + 1}`, [da, db]));
    });

    console.log(`Grafo carregado: ${disciplinas.length} disciplinas e ${conflitos.length} conflitos.`);
}

main();