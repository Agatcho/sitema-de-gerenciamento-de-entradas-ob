document.addEventListener('DOMContentLoaded', () => {
    // --- Referências aos elementos HTML ---
    const capitalTotalInput = document.getElementById('capitalTotal');
    const metaDiariaInput = document.getElementById('metaDiaria');
    const stopLossDiarioInput = document.getElementById('stopLossDiario');
    const payoutCorretoraInput = document.getElementById('payoutCorretora');
    const chancesPorDiaInput = document.getElementById('chancesPorDia');

    const calcularBtn = document.getElementById('calcularBtn');
    const lossBtn = document.getElementById('lossBtn');
    const winBtn = document.getElementById('winBtn');

    const resultadoDiaSpan = document.getElementById('resultadoDia');
    const descricaoOperacaoSpan = document.getElementById('descricaoOperacao');
    const valorDeEntradaSpan = document.getElementById('valorDeEntrada');
    const lucroEsperadoSpan = document.getElementById('lucroEsperado');
    
    // Referência ao container do histórico
    const historyLog = document.querySelector('.history-log');

    // --- Variáveis de Estado ---
    let metaDiaria = 0;
    let stopLossDiario = 0;
    let payoutCorretora = 0; 
    let chancesPorDia = 0;
    
    let resultadoDiaAtual = 0;
    let operacoesRealizadas = 0;
    let totalLosses = 0;
    const MAX_LOSSES = 3; 

    // VARIÁVEIS CRUCIAIS PARA O SOROS
    let valorInicialEntrada = 0; // O primeiro stake (base para o Soros)
    let valorAcumuladoParaSoros = 0; // Acumula o lucro para a próxima entrada
    let valorEntradaAtual = 0; // O valor que será efetivamente usado na próxima op.

    // --- Funções de Cálculo e Regra ---

    function calcularValorInicialEntrada(stopLoss, chances) {
        if (chances <= 0 || stopLoss <= 0) return 0;
        return (stopLoss / chances); 
    }

    function calcularLucroEsperado(valorEntrada, payout) {
        const entrada = parseFloat(valorEntrada);
        return (entrada * payout);
    }

    function deveBloquear() {
        // Bloqueia se o cálculo inicial não foi feito
        if (valorInicialEntrada <= 0 && operacoesRealizadas === 0) return true; 
        
        const metaAtingida = resultadoDiaAtual >= metaDiaria;
        const stopLossAtingido = resultadoDiaAtual <= -stopLossDiario;
        const limiteLossesAtingido = totalLosses >= MAX_LOSSES;
        
        // Bloqueia se qualquer uma das condições de parada for atingida
        return metaAtingida || stopLossAtingido || limiteLossesAtingido;
    }

    // --- Função para Adicionar Registro ao Histórico ---
    function adicionarRegistro(resultado, entradaUsada, lucroOperacao) {
        
        let entryClass = '';
        let resultadoExibido = '';
        let operacaoCount = operacoesRealizadas;

        // Se a operação acabou de ser registrada, a descrição da próxima operação já foi atualizada
        // A descrição da operação atual é a operação anterior a próxima
        if (deveBloquear() || resultado === 'WIN' || resultado === 'LOSS') {
             operacaoCount = operacoesRealizadas;
        }


        if (resultado === 'WIN') {
            entryClass = 'win-entry';
            resultadoExibido = `<span style="color:var(--win-color);">Lucro: $ ${lucroOperacao.toFixed(2)}</span>`;
        } else { // LOSS
            entryClass = 'loss-entry';
            resultadoExibido = `<span style="color:var(--loss-color);">Perda: $ ${entradaUsada.toFixed(2)}</span>`; 
        }

        const newEntry = document.createElement('div');
        newEntry.classList.add('log-entry', entryClass);

        newEntry.innerHTML = `
            <span class="log-value">Op. ${operacaoCount}</span>
            <span class="log-value">Entrada: $ ${entradaUsada.toFixed(2)}</span>
            <span class="payout">Payout: ${(payoutCorretora * 100).toFixed(0)}%</span>
            <span class="log-result">${resultadoExibido}</span>
        `;

        // Insere o novo registro no TOPO do histórico
        historyLog.prepend(newEntry);
    }

    // --- Função Principal de Atualização da Interface e Lógica ---
    function atualizarInterface(alertaManual = '') {
        
        let lucroEsperadoAtual = 0;
        let entradaProximaOperacao = 0;

        // 1. Determina o Valor de Entrada da Próxima Operação (apenas se não estiver bloqueado)
        if (!deveBloquear()) {
            if (operacoesRealizadas === 0) {
                entradaProximaOperacao = valorInicialEntrada; 
            } else {
                entradaProximaOperacao = valorInicialEntrada + valorAcumuladoParaSoros;
            }
            lucroEsperadoAtual = calcularLucroEsperado(entradaProximaOperacao, payoutCorretora);
        }

        // 2. Atualiza os Spans
        resultadoDiaSpan.textContent = `$ ${resultadoDiaAtual.toFixed(2)}`;
        
        // --- Lógica de Zerar Campos e Mudar Descrição após Bloqueio / Inicialização ---
        if (deveBloquear()) {
            
            // Zera os campos conforme solicitado
            valorDeEntradaSpan.textContent = '$ 0.00';
            lucroEsperadoSpan.textContent = '$ 0.00';
            
            // Altera a descrição 
            if (valorInicialEntrada <= 0) {
                // Se ainda não calculou (e está na inicialização da página)
                descricaoOperacaoSpan.textContent = 'Aguardando Cálculo';
            } else {
                // Se foi bloqueado por Stop Loss, Meta ou Max Losses
                descricaoOperacaoSpan.textContent = 'Finalize o seu Dia!';
            }
            
            // Bloqueio
            lossBtn.disabled = true;
            winBtn.disabled = true;
            lossBtn.style.opacity = '0.5';
            winBtn.style.opacity = '0.5';
            
            // Lógica de Alerta
            let mensagem = alertaManual || '';
            if (resultadoDiaAtual >= metaDiaria) {
                 mensagem = 'Meta Diária atingida. SUCESSO.';
            } else if (totalLosses >= MAX_LOSSES) {
                 mensagem = `LIMITE DE LOSSES (${MAX_LOSSES}) atingido. BLOQUEIO.`;
            } else if (resultadoDiaAtual <= -stopLossDiario) {
                 mensagem = 'STOP LOSS FINANCEIRO atingido. BLOQUEIO.';
            } else if (valorInicialEntrada <= 0) {
                 mensagem = 'Primeiro, clique em "Calcular Gerenciamento".';
            }
            
            if (lossBtn.dataset.blocked !== mensagem) {
                // Evita múltiplos alerts
                if (alertaManual !== 'Aguardando cálculo inicial.') {
                     alert(mensagem);
                }
                lossBtn.dataset.blocked = mensagem; 
            }

        } else {
            // Se NÃO estiver bloqueado, mostra os valores calculados
            valorEntradaAtual = entradaProximaOperacao; // Define a entrada para ser usada no clique
            
            descricaoOperacaoSpan.textContent = `Entrada ${operacoesRealizadas + 1}`;
            valorDeEntradaSpan.textContent = `$ ${valorEntradaAtual.toFixed(2)}`; 
            lucroEsperadoSpan.textContent = `$ ${lucroEsperadoAtual.toFixed(2)}`;

            // Reativa botões
            lossBtn.disabled = false;
            winBtn.disabled = false;
            lossBtn.style.opacity = '1';
            winBtn.style.opacity = '1';
            delete lossBtn.dataset.blocked; 
        }

        // 3. Lógica de Cores
        resultadoDiaSpan.classList.remove('positive', 'negative', 'negative-alert');
        if (resultadoDiaAtual >= metaDiaria) {
            resultadoDiaSpan.classList.add('positive');
        } else if (resultadoDiaAtual <= -stopLossDiario * 0.8 || totalLosses >= MAX_LOSSES - 1) { 
             resultadoDiaSpan.classList.add('negative-alert');
        } else if (resultadoDiaAtual < 0) {
            resultadoDiaSpan.classList.add('negative');
        } else {
            resultadoDiaSpan.classList.add('positive');
        }
    }

    // --- Event Listeners ---

    // 1. Inicializa / Recalcula o Gerenciamento
    calcularBtn.addEventListener('click', () => {
        // Leitura e parse dos inputs
        metaDiaria = parseFloat(metaDiariaInput.value) || 0;
        stopLossDiario = parseFloat(stopLossDiarioInput.value) || 0;
        payoutCorretora = parseFloat(payoutCorretoraInput.value) / 100 || 0;
        chancesPorDia = parseInt(chancesPorDiaInput.value) || 1;

        // Reinicia o estado
        resultadoDiaAtual = 0;
        operacoesRealizadas = 0;
        totalLosses = 0;
        valorAcumuladoParaSoros = 0;
        historyLog.innerHTML = ''; // Limpa o histórico visual
        
        valorInicialEntrada = calcularValorInicialEntrada(stopLossDiario, chancesPorDia);
        
        if (valorInicialEntrada <= 0) {
            atualizarInterface('Erro: Stop Loss e Chances devem ser > 0 para calcular a entrada base.');
            return;
        }

        atualizarInterface('Gerenciamento calculado. Pressione WIN/LOSS.');
    });

    // 2. Botão de LOSS
    lossBtn.addEventListener('click', () => {
        if (deveBloquear()) return;
        
        const entradaUsada = valorEntradaAtual; 
        resultadoDiaAtual -= entradaUsada;
        totalLosses++;
        operacoesRealizadas++;
        valorAcumuladoParaSoros = 0; 
        
        adicionarRegistro('LOSS', entradaUsada, -entradaUsada);

        atualizarInterface();
    });

    // 3. Botão de WIN (Lógica do Soros / Mão Composta)
    winBtn.addEventListener('click', () => {
        if (deveBloquear()) return;
        
        const lucroDaOperacao = calcularLucroEsperado(valorEntradaAtual, payoutCorretora);
        const entradaUsada = valorEntradaAtual; 

        resultadoDiaAtual += lucroDaOperacao; 
        valorAcumuladoParaSoros += lucroDaOperacao; 
        operacoesRealizadas++;
        
        adicionarRegistro('WIN', entradaUsada, lucroDaOperacao);
        
        atualizarInterface();
    });

    // --- Inicialização na abertura da página (DOM Ready) ---
    // Apenas carrega os valores dos inputs para as variáveis (sem calcular)
    metaDiaria = parseFloat(metaDiariaInput.value) || 0;
    stopLossDiario = parseFloat(stopLossDiarioInput.value) || 0;
    payoutCorretora = parseFloat(payoutCorretoraInput.value) / 100 || 0;
    chancesPorDia = parseInt(chancesPorDiaInput.value) || 1;
    
    // Força o valorInicialEntrada a ser 0.00 para que 'deveBloquear' seja true
    // no primeiro load, exibindo 'Aguardando Cálculo'.
    valorInicialEntrada = 0; 

    atualizarInterface('Aguardando cálculo inicial.');
});