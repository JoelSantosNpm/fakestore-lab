---
name: verify
description: Verifica un cambio de FakeStore Labs antes de darlo por terminado — ejecuta los quality gates, revisa el diff en busca de tests debilitados y comprueba las reglas del repo que ESLint no cubre. Úsala siempre al terminar de implementar o corregir código, y antes de commitear, abrir un PR o afirmar que algo funciona.
argument-hint: '[full]'
allowed-tools: Bash(bash .claude/skills/verify/scripts/check.sh*) Bash(git diff *) Bash(git log *) Bash(git status*) Read Grep Glob
---

# Verify

Regla de base: nada se da por terminado, arreglado o "en verde" sin la salida de un comando
ejecutado **en este turno**. "Debería pasar" o "parece correcto" no son pruebas. Si algo no se
pudo ejecutar, el informe lo dice.

## 1. Gates

```bash
bash .claude/skills/verify/scripts/check.sh        # rápido: typecheck + eslint y vitest de lo cambiado
bash .claude/skills/verify/scripts/check.sh full   # los cinco gates, e2e incluido
```

- Modo rápido mientras se itera. Modo `full` al cerrar (antes del commit final o del PR), cuando
  se invoca como `/verify full`, o si el script avisa de que el modo rápido no basta (el diff toca
  `e2e/` o configuración que afecta a todo el repo).
- Manda el exit code. Si un paso falla, se corrige la causa y se vuelve a ejecutar.
- Prohibido para conseguir el verde: relajar o borrar un test cuyo comportamiento esperado no ha
  cambiado, añadir `.skip`, suprimir lint o tipos, o subir umbrales.
- Antes de dar por bueno un fallo extraño, mirar "Gotchas" en `CLAUDE.md` (falsos positivos conocidos).
- El paso "Instrucciones" (`check-instructions.mjs`) mide el presupuesto de `CLAUDE.md` y
  `.claude/rules/`: si falla, se mueve a una regla con `paths` o a `docs/` lo situacional, no se sube el límite.
- Los pasos "agents" y "skills" (`claude plugin validate`) solo corren si el diff toca un subagente
  o un `SKILL.md`. Sin el CLI de `claude` en el `PATH` se saltan con un AVISO: dilo en el informe.

## 2. Diff

Leer `git diff $(git merge-base HEAD origin/main)` entero y contrastarlo con lo que se pidió.

- Las "Señales en el diff" del script no fallan solas: cada una se justifica en el informe o se corrige.
- Test modificado: ¿cambió el comportamiento que especifica, o solo se ha aflojado para que pase?
  Ejemplos de aflojar: `toBeTruthy()` donde había un valor, casos eliminados, esperas más largas,
  un `getBy` que pasa a `queryBy` sin motivo.
- Si se quitan más `expect()` de los que se añaden, explicar por qué.

## 3. Reglas del repo que ESLint no cubre

Solo las que toque el diff (detalle en `CLAUDE.md` y en `.claude/rules/`). Las reglas con `paths`
no tienen por qué estar en contexto: lee el frontmatter de cada `.claude/rules/*.md` y lee entera
cada una con algún glob que coincida con un fichero del diff.

- Lógica nueva con su test en el nivel de su capa ("Alcance de testing"). Sin él, no está hecho.
- `@x/<nombre>` lo importa solo el slice `<nombre>`.
- Tipos de dominio con `z.infer` desde el schema de `entities/`, sin interfaces duplicadas.
- Evento de analytics nuevo o con payload distinto → tabla de `.claude/rules/analytics.md`
  actualizada. Patrón nuevo que otros repetirán → línea nueva en la regla cuyos `paths` lo cubren
  (o en "Convenciones" de `CLAUDE.md`, si es transversal).
- `DevToolsPanel` siempre visible: nada lo condiciona al entorno.
- Toasts solo con Sileo, desde `features/*/model`.
- `docs/SPEC.md` y `README.md` al día si el cambio les afecta.

## 4. Informe

```
Verificación: OK | FALLA (modo fast | full)
- typecheck ✅ · eslint ✅ · vitest ✅ 12 tests · …   ← con extracto de la salida en los fallos
Señales: ninguna | <cada una y por qué está bien o qué se ha corregido>
Reglas del repo: <las que aplican y si se cumplen>
Sin verificar: <lo que no se ejecutó y por qué, p. ej. e2e en modo rápido>
```

Si algo falla y no se puede corregir dentro de la tarea, el veredicto es FALLA, no "OK con matices".
