
export default async function handler(req, res) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({
      sucesso: false,
      mensagem: "Configuração do banco incompleta."
    });
  }

  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({
      sucesso: false,
      mensagem: "Método não permitido."
    });
  }

  const headers = {
    apikey: supabaseKey,
    Authorization: `Bearer ${supabaseKey}`,
    "Content-Type": "application/json"
  };

  async function consultarTabela(tabela, parametros = "") {
    const resposta = await fetch(
      `${supabaseUrl}/rest/v1/${tabela}?${parametros}`,
      { headers }
    );

    const dados = await resposta.json();

    if (!resposta.ok) {
      throw new Error(`Falha ao consultar ${tabela}`);
    }

    return dados;
  }

  async function inserirTabela(tabela, registros) {
    const resposta = await fetch(
      `${supabaseUrl}/rest/v1/${tabela}`,
      {
        method: "POST",
        headers: {
          ...headers,
          Prefer: "return=representation"
        },
        body: JSON.stringify(registros)
      }
    );

    const dados = await resposta.json();

    if (!resposta.ok) {
      throw new Error(`Falha ao gravar ${tabela}`);
    }

    return dados;
  }

  try {
    // CONSULTAR SORTEIOS, PARTICIPANTES E RESULTADOS
    if (req.method === "GET") {
      const sorteiosId = req.query?.sorteio_id;

      const filtro = sorteiosId
        ? `sorteio_id=eq.${encodeURIComponent(sorteiosId)}&`
        : "";

      const [sorteios, participantes, resultados] = await Promise.all([
        consultarTabela(
          "sorteios",
          "select=*&order=created_at.desc"
        ),
        consultarTabela(
          "participantes",
          `${filtro}select=*&order=created_at.asc`
        ),
        consultarTabela(
          "resultados",
          `${filtro}select=*&order=created_at.desc`
        )
      ]);

      return res.status(200).json({
        sucesso: true,
        sorteios,
        participantes,
        resultados
      });
    }

    const corpo = req.body || {};
    const acao = corpo.acao;

    // CRIAR SORTEIO
    if (acao === "criar_sorteio") {
      const premio = String(corpo.premio || "").trim();

      if (!premio) {
        return res.status(400).json({
          sucesso: false,
          mensagem: "Informe o prêmio."
        });
      }

      const dados = await inserirTabela("sorteios", {
        premio,
        publicacao_url: corpo.publicacao_url || null,
        regras: corpo.regras || null,
        data_sorteio: corpo.data_sorteio || null,
        status: "rascunho"
      });

      return res.status(201).json({
        sucesso: true,
        sorteio: dados[0]
      });
    }

    // SALVAR PARTICIPANTES
    if (acao === "salvar_participantes") {
      const sorteio_id = corpo.sorteio_id;
      const lista = corpo.participantes;

      if (!sorteio_id || !Array.isArray(lista) || !lista.length) {
        return res.status(400).json({
          sucesso: false,
          mensagem: "Informe o sorteio e os participantes."
        });
      }

      const registros = lista
        .filter(p => p && String(p.instagram_username || "").trim())
        .map(p => ({
          sorteio_id,
          instagram_username: String(p.instagram_username)
            .trim()
            .replace(/^@/, ""),
          comentario: p.comentario || null,
          comentario_id: p.comentario_id || null
        }));

      if (!registros.length) {
        return res.status(400).json({
          sucesso: false,
          mensagem: "Nenhum participante válido."
        });
      }

      const dados = await inserirTabela("participantes", registros);

      return res.status(201).json({
        sucesso: true,
        quantidade: dados.length,
        participantes: dados
      });
    }

    // REGISTRAR GANHADOR
    if (acao === "salvar_resultado") {
      const { sorteio_id, participante_id } = corpo;

      if (!sorteio_id || !participante_id) {
        return res.status(400).json({
          sucesso: false,
          mensagem: "Informe o sorteio e o ganhador."
        });
      }

      const participantes = await consultarTabela(
        "participantes",
        `select=id,sorteio_id&id=eq.${encodeURIComponent(participante_id)}&sorteio_id=eq.${encodeURIComponent(sorteio_id)}`
      );

      if (!participantes.length) {
        return res.status(400).json({
          sucesso: false,
          mensagem: "O participante não pertence a este sorteio."
        });
      }

      const dados = await inserirTabela("resultados", {
        sorteio_id,
        participante_id,
        posicao: 1
      });

      const resposta = await fetch(
        `${supabaseUrl}/rest/v1/sorteios?id=eq.${encodeURIComponent(sorteio_id)}`,
        {
          method: "PATCH",
          headers: {
            ...headers,
            Prefer: "return=minimal"
          },
          body: JSON.stringify({ status: "concluido" })
        }
      );

      if (!resposta.ok) {
        throw new Error("Falha ao atualizar o status do sorteio.");
      }

      return res.status(201).json({
        sucesso: true,
        resultado: dados[0]
      });
    }

    // ATUALIZAR STATUS DO SORTEIO
    if (acao === "atualizar_status") {
      const { sorteio_id, status } = corpo;
      const permitidos = [
        "rascunho",
        "importando",
        "concluido",
        "cancelado"
      ];

      if (!sorteio_id || !permitidos.includes(status)) {
        return res.status(400).json({
          sucesso: false,
          mensagem: "Sorteio ou status inválido."
        });
      }

      const resposta = await fetch(
        `${supabaseUrl}/rest/v1/sorteios?id=eq.${encodeURIComponent(sorteio_id)}`,
        {
          method: "PATCH",
          headers: {
            ...headers,
            Prefer: "return=representation"
          },
          body: JSON.stringify({ status })
        }
      );

      const dados = await resposta.json();

      if (!resposta.ok) {
        throw new Error("Falha ao atualizar o sorteio.");
      }

      return res.status(200).json({
        sucesso: true,
        sorteio: dados[0] || null
      });
    }

    return res.status(400).json({
      sucesso: false,
      mensagem: "Ação não reconhecida."
    });

  } catch (erro) {
    console.error("Erro na API de sorteios:", erro);

    return res.status(500).json({
      sucesso: false,
      mensagem: "Erro interno ao acessar o banco de dados."
    });
  }
}
