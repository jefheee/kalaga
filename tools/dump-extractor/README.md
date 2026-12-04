# `@kalaga/dump-extractor`

Contratos, configuração de alvos e verificação *in-place* (somente leitura e streaming de cabeçalho de 64 bytes) para a dump **GTA6.Xbox.v1.0.2.1-CYBERLEEK**.

> [!IMPORTANT]
> Nunca mova ou copie a dump (~120+ GB) para dentro do repositório `kalaga/`. Mantenha-a em `D:\Jogos\GTA6.Xbox.v1.0.2.1-CYBERLEEK` e aponte `GTA6_DUMP_DIR` no `.env` (gitignored).

## Comandos
```bash
# Verificar todos os alvos reais (EXE, RPFs leves e TTPFs) e gerar dump_manifest.json
npm run dump:verify

# Exibir contratos de linha de comando para ferramentas RAGE 9
npm run cli --workspace=tools/dump-extractor -- plan
```
