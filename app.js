const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const UI_FONT = "'Baloo 2', cursive";
const EMOJI_FONT = "'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";

const THEMES = {
  animals: {
    label: "动物主题",
    title: "动物数独乐园",
    eyebrow: "Kid Sudoku",
    subtitle: "把可爱的动物放进格子里，让每一行和每一列都不重复。",
    rule: "规则：每一行和每一列都要刚好出现一次每种动物",
    trayTitle: "动物托盘",
    emptyLabel: "🚫",
    emptyHint: "清空",
    selectedText: (symbol) => `选中了 ${symbol}，去放进格子里吧`,
    keyboardText: (symbol) => `键盘选中了 ${symbol}`,
    seatText: "给小动物安排座位吧",
    selectFirstText: "先点一个格子，再来选小动物",
    filteredText: "当前格子的可选项已经帮你筛好啦",
    fixedText: "这个位置已经坐好啦，换一个空格吧",
    emptyCellText: (count) => `这个空格可以放 ${count} 个小动物，右边还有“空位”按钮`,
    replaceText: (symbol) => `这个格子现在是 ${symbol}，可以换成别的可选动物`,
    invalidText: "有两只小动物挤到一起啦，换一换吧",
    successText: "太棒啦，你帮所有动物都找到座位了！",
    continueText: "做得很好，继续加油",
    clearedText: "空出来啦，试试别的小动物",
    impossibleText: "这个格子不能放这个动物哦",
    almostDoneText: "已经快完成啦，检查一下有没有重复",
    hintText: "提示送到，看看闪闪发光的格子",
    welcomeText: (size, badge) => `欢迎来到 ${size}x${size} ${badge}`,
    setBySize: {
      3: ["🐶", "🐱", "🐰"],
      4: ["🐶", "🐱", "🐰", "🐼"],
      5: ["🐶", "🐱", "🐰", "🐼", "🦊"],
    },
  },
  cars: {
    label: "汽车主题",
    title: "汽车数独乐园",
    eyebrow: "Kid Garage",
    subtitle: "把不同类型的小汽车开进格子里，让每一行和每一列都不重复。",
    rule: "规则：每一行和每一列都要刚好出现一次每种汽车",
    trayTitle: "汽车车库",
    emptyLabel: "🚫",
    emptyHint: "清空",
    selectedText: (symbol) => `选中了 ${symbol}，把它开进格子里吧`,
    keyboardText: (symbol) => `键盘选中了 ${symbol}`,
    seatText: "给小汽车安排车位吧",
    selectFirstText: "先点一个格子，再来选小汽车",
    filteredText: "当前车位的可选汽车已经帮你筛好啦",
    fixedText: "这个位置已经停好车啦，换一个空格吧",
    emptyCellText: (count) => `这个空格可以放 ${count} 辆小汽车，右边还有“空位”按钮`,
    replaceText: (symbol) => `这个格子现在是 ${symbol}，可以换成别的可选汽车`,
    invalidText: "两辆小汽车停重复啦，换一换吧",
    successText: "太棒啦，所有小汽车都停进正确车位了！",
    continueText: "做得很好，继续加油",
    clearedText: "车位清空啦，试试别的小汽车",
    impossibleText: "这个车位不能停这辆车哦",
    almostDoneText: "已经快完成啦，检查一下有没有重复",
    hintText: "提示送到，看看闪闪发光的车位",
    welcomeText: (size, badge) => `欢迎来到 ${size}x${size} ${badge}`,
    setBySize: {
      3: ["🚗", "🚙", "🚕"],
      4: ["🚗", "🚙", "🚕", "🚓"],
      5: ["🚗", "🚙", "🚕", "🚓", "🚌"],
    },
  },
};

const DIFFICULTY_CONFIG = {
  3: { clues: 4, badge: "热身关" },
  4: { clues: 8, badge: "成长关" },
  5: { clues: 11, badge: "挑战关" },
};

const state = {
  gridSize: 3,
  theme: "animals",
  symbols: THEMES.animals.setBySize[3],
  solution: [],
  puzzle: [],
  selectedCell: null,
  selectedAnimalIndex: null,
  status: THEMES.animals.seatText,
  solved: false,
  invalidCells: new Set(),
  mode: "playing",
  paletteRects: [],
  cellRects: [],
  uiRects: {},
  lastHint: null,
  layout: {
    width: 900,
    height: 680,
    compact: false,
  },
};

function currentTheme() {
  return THEMES[state.theme];
}

function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeLatinSquare(size) {
  const base = Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, col) => (row + col) % size)
  );
  const symbolMap = shuffle([...Array(size).keys()]);
  const rowOrder = shuffle([...Array(size).keys()]);
  const colOrder = shuffle([...Array(size).keys()]);
  return rowOrder.map((row) => colOrder.map((col) => symbolMap[base[row][col]]));
}

function cloneGrid(grid) {
  return grid.map((row) => [...row]);
}

function candidatesFor(grid, row, col, size) {
  if (grid[row][col] !== null) return [];
  const used = new Set();
  for (let i = 0; i < size; i += 1) {
    if (grid[row][i] !== null) used.add(grid[row][i]);
    if (grid[i][col] !== null) used.add(grid[i][col]);
  }
  const result = [];
  for (let v = 0; v < size; v += 1) {
    if (!used.has(v)) result.push(v);
  }
  return shuffle(result);
}

function countSolutions(grid, size, limit = 2) {
  let target = null;
  let bestCandidates = null;

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (grid[row][col] !== null) continue;
      const choices = candidatesFor(grid, row, col, size);
      if (choices.length === 0) return 0;
      if (!bestCandidates || choices.length < bestCandidates.length) {
        bestCandidates = choices;
        target = { row, col };
      }
    }
  }

  if (!target) return 1;

  let solutions = 0;
  for (const candidate of bestCandidates) {
    grid[target.row][target.col] = candidate;
    solutions += countSolutions(grid, size, limit - solutions);
    if (solutions >= limit) break;
  }
  grid[target.row][target.col] = null;
  return solutions;
}

function createPuzzle(size) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    const solution = makeLatinSquare(size);
    const puzzle = cloneGrid(solution);
    const order = shuffle(
      Array.from({ length: size * size }, (_, index) => ({
        row: Math.floor(index / size),
        col: index % size,
      }))
    );

    for (const { row, col } of order) {
      const keepCount =
        puzzle.flat().filter((value) => value !== null).length;
      if (keepCount <= DIFFICULTY_CONFIG[size].clues) break;
      const saved = puzzle[row][col];
      puzzle[row][col] = null;
      const gridForSolve = cloneGrid(puzzle);
      if (countSolutions(gridForSolve, size, 2) !== 1) {
        puzzle[row][col] = saved;
      }
    }

    const remaining = puzzle.flat().filter((value) => value !== null).length;
    if (remaining <= DIFFICULTY_CONFIG[size].clues + 1) {
      return { solution, puzzle };
    }
  }

  const solution = makeLatinSquare(size);
  const puzzle = cloneGrid(solution);
  const fixed = DIFFICULTY_CONFIG[size].clues;
  const cells = shuffle(Array.from({ length: size * size }, (_, i) => i));
  for (let i = fixed; i < cells.length; i += 1) {
    const index = cells[i];
    puzzle[Math.floor(index / size)][index % size] = null;
  }
  return { solution, puzzle };
}

function setDifficulty(size) {
  const parsed = Number(size);
  state.gridSize = parsed;
  state.symbols = currentTheme().setBySize[parsed];
  const { solution, puzzle } = createPuzzle(parsed);
  state.solution = solution;
  state.puzzle = puzzle.map((row) =>
    row.map((value) =>
      value === null ? { value: null, fixed: false } : { value, fixed: true }
    )
  );
  state.selectedCell = null;
  state.selectedAnimalIndex = null;
  state.status = currentTheme().welcomeText(parsed, DIFFICULTY_CONFIG[parsed].badge);
  state.solved = false;
  state.invalidCells.clear();
  state.lastHint = null;
  syncDifficultyButtons();
  render();
}

function syncDifficultyButtons() {
  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.classList.toggle("active", Number(btn.dataset.size) === state.gridSize);
  });
}

function syncThemeButtons() {
  document.querySelectorAll(".theme-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.theme === state.theme);
  });
}

function setTheme(theme) {
  state.theme = theme;
  state.symbols = currentTheme().setBySize[state.gridSize];
  state.selectedAnimalIndex = null;
  state.status = currentTheme().welcomeText(state.gridSize, DIFFICULTY_CONFIG[state.gridSize].badge);
  syncThemeButtons();
  render();
}

function checkBoard() {
  const invalid = new Set();
  const size = state.gridSize;

  for (let row = 0; row < size; row += 1) {
    const seen = new Map();
    for (let col = 0; col < size; col += 1) {
      const value = state.puzzle[row][col].value;
      if (value === null) continue;
      if (seen.has(value)) {
        invalid.add(`${row}-${col}`);
        invalid.add(`${row}-${seen.get(value)}`);
      } else {
        seen.set(value, col);
      }
    }
  }

  for (let col = 0; col < size; col += 1) {
    const seen = new Map();
    for (let row = 0; row < size; row += 1) {
      const value = state.puzzle[row][col].value;
      if (value === null) continue;
      if (seen.has(value)) {
        invalid.add(`${row}-${col}`);
        invalid.add(`${seen.get(value)}-${col}`);
      } else {
        seen.set(value, row);
      }
    }
  }

  state.invalidCells = invalid;
  const completed = state.puzzle.every((row) => row.every((cell) => cell.value !== null));
  state.solved = completed && invalid.size === 0;
  if (state.solved) {
    state.status = currentTheme().successText;
    state.mode = "won";
  } else if (invalid.size > 0) {
    state.status = currentTheme().invalidText;
    state.mode = "playing";
  } else {
    state.status = currentTheme().continueText;
    state.mode = "playing";
  }
}

function getAvailableValuesForCell(row, col) {
  const cell = state.puzzle[row][col];
  if (cell.fixed) return new Set();

  const used = new Set();
  for (let index = 0; index < state.gridSize; index += 1) {
    if (index !== col) {
      const rowValue = state.puzzle[row][index].value;
      if (rowValue !== null) used.add(rowValue);
    }
    if (index !== row) {
      const colValue = state.puzzle[index][col].value;
      if (colValue !== null) used.add(colValue);
    }
  }

  const allowed = new Set();
  for (let value = 0; value < state.gridSize; value += 1) {
    if (!used.has(value)) allowed.add(value);
  }
  if (cell.value !== null) {
    allowed.add(cell.value);
  }
  return allowed;
}

function selectCell(row, col) {
  const cell = state.puzzle[row][col];
  if (cell.fixed) {
    state.selectedAnimalIndex = null;
    state.selectedCell = null;
    state.status = currentTheme().fixedText;
    render();
    return;
  }

  state.selectedCell = { row, col };
  state.selectedAnimalIndex = cell.value;
  const options = getAvailableValuesForCell(row, col).size;
  state.status =
    cell.value === null
      ? currentTheme().emptyCellText(options)
      : currentTheme().replaceText(state.symbols[cell.value]);
  render();
}

function placeSelectedAnimal() {
  if (!state.selectedCell || state.selectedAnimalIndex === null) return;
  const { row, col } = state.selectedCell;
  const cell = state.puzzle[row][col];
  if (cell.fixed) return;
  cell.value = state.selectedAnimalIndex;
  state.lastHint = null;
  checkBoard();
  render();
}

function eraseSelectedCell() {
  if (!state.selectedCell) return;
  const { row, col } = state.selectedCell;
  const cell = state.puzzle[row][col];
  if (cell.fixed) return;
  cell.value = null;
  state.invalidCells.delete(`${row}-${col}`);
  state.status = currentTheme().clearedText;
  state.lastHint = null;
  checkBoard();
  render();
}

function getPaletteOptions() {
  const canClear =
    !!state.selectedCell &&
    !state.puzzle[state.selectedCell.row][state.selectedCell.col].fixed &&
    state.puzzle[state.selectedCell.row][state.selectedCell.col].value !== null;

  const allowed =
    state.selectedCell &&
    !state.puzzle[state.selectedCell.row][state.selectedCell.col].fixed
      ? getAvailableValuesForCell(state.selectedCell.row, state.selectedCell.col)
      : null;

  return [
    ...state.symbols.map((animal, index) => ({
      type: "animal",
      animal,
      index,
      enabled: allowed ? allowed.has(index) : false,
      active: state.selectedAnimalIndex === index,
    })),
    {
      type: "clear",
      label: currentTheme().emptyLabel,
      hint: currentTheme().emptyHint,
      enabled: canClear,
      active: false,
    },
  ];
}

function giveHint() {
  const openCells = [];
  for (let row = 0; row < state.gridSize; row += 1) {
    for (let col = 0; col < state.gridSize; col += 1) {
      if (!state.puzzle[row][col].fixed && state.puzzle[row][col].value === null) {
        openCells.push({ row, col });
      }
    }
  }

  if (openCells.length === 0) {
    state.status = currentTheme().almostDoneText;
    render();
    return;
  }

  const pick = openCells[Math.floor(Math.random() * openCells.length)];
  state.puzzle[pick.row][pick.col].value = state.solution[pick.row][pick.col];
  state.lastHint = pick;
  state.selectedCell = pick;
  state.status = currentTheme().hintText;
  checkBoard();
  render();
}

function resizeCanvas() {
  const parentWidth = canvas.parentElement?.clientWidth || 900;
  const compact = parentWidth < 720;
  const designWidth = compact ? 420 : 900;
  const designHeight = compact ? 980 : 680;
  const cssWidth = Math.min(parentWidth, compact ? 420 : 900);
  const cssHeight = (cssWidth * designHeight) / designWidth;
  const dpr = window.devicePixelRatio || 1;

  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;
  canvas.width = Math.round(designWidth * dpr);
  canvas.height = Math.round(designHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  state.layout = {
    width: designWidth,
    height: designHeight,
    compact,
  };
}

function drawRoundedRect(x, y, width, height, radius, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function drawWrappedText(text, x, y, maxWidth, lineHeight) {
  const chars = [...text];
  let line = "";
  let currentY = y;

  for (const char of chars) {
    const testLine = line + char;
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = char;
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }

  if (line) {
    ctx.fillText(line, x, currentY);
  }
}

function renderBackground() {
  const { width, height } = state.layout;
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#fff6d6");
  gradient.addColorStop(1, "#ffc7d2");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  const clouds = [
    [120, 84, 56],
    [740, 96, 64],
    [196, 620, 46],
    [810, 590, 54],
  ];
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  clouds.forEach(([x, y, r]) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.arc(x + r * 0.75, y - 10, r * 0.75, 0, Math.PI * 2);
    ctx.arc(x + r * 1.4, y + 8, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
  });
}

function render() {
  resizeCanvas();
  renderBackground();

  const { width, height, compact } = state.layout;
  const shell = compact
    ? { x: 12, y: 12, width: width - 24, height: height - 24, radius: 24 }
    : { x: 36, y: 28, width: 828, height: 624, radius: 30 };

  drawRoundedRect(
    shell.x,
    shell.y,
    shell.width,
    shell.height,
    shell.radius,
    "rgba(255,255,255,0.78)",
    "rgba(255,255,255,0.96)"
  );

  ctx.fillStyle = "#5b426a";
  ctx.font = compact ? `700 28px ${UI_FONT}` : `700 36px ${UI_FONT}`;
  ctx.fillText(currentTheme().title, compact ? 28 : 70, compact ? 58 : 82);

  ctx.font = compact ? `600 16px ${UI_FONT}` : `600 20px ${UI_FONT}`;
  ctx.fillStyle = "#8e7194";
  const ruleText = currentTheme().rule;
  if (compact) {
    ctx.fillText(ruleText, 28, 84);
  } else {
    ctx.fillText(ruleText, 70, 112);
  }

  const badge = `${state.gridSize}x${state.gridSize} ${DIFFICULTY_CONFIG[state.gridSize].badge}`;
  const badgeRect = compact
    ? { x: width - 128, y: 26, width: 98, height: 34, radius: 17 }
    : { x: 662, y: 52, width: 150, height: 42, radius: 20 };
  drawRoundedRect(
    badgeRect.x,
    badgeRect.y,
    badgeRect.width,
    badgeRect.height,
    badgeRect.radius,
    "rgba(255,196,128,0.92)",
    null
  );
  ctx.fillStyle = "#7a4a37";
  ctx.font = compact ? `700 15px ${UI_FONT}` : `700 20px ${UI_FONT}`;
  ctx.fillText(badge, compact ? width - 113 : 682, compact ? 48 : 79);

  const boardSize = compact ? 300 : 380;
  const boardX = compact ? (width - boardSize) / 2 : 96;
  const boardY = compact ? 126 : 170;
  const cellSize = boardSize / state.gridSize;

  state.cellRects = [];
  drawRoundedRect(
    boardX - 16,
    boardY - 16,
    boardSize + 32,
    boardSize + 32,
    compact ? 22 : 28,
    "rgba(255,255,255,0.7)",
    null
  );

  for (let row = 0; row < state.gridSize; row += 1) {
    state.cellRects[row] = [];
    for (let col = 0; col < state.gridSize; col += 1) {
      const x = boardX + col * cellSize;
      const y = boardY + row * cellSize;
      const key = `${row}-${col}`;
      const isSelected = state.selectedCell && state.selectedCell.row === row && state.selectedCell.col === col;
      const isInvalid = state.invalidCells.has(key);
      const isHint = state.lastHint && state.lastHint.row === row && state.lastHint.col === col;
      const cell = state.puzzle[row][col];

      let fill = cell.fixed ? "#fff3d3" : "rgba(255,255,255,0.92)";
      if (isSelected) fill = "#dff8ff";
      if (isInvalid) fill = "#ffd6df";
      if (isHint) fill = "#dbffe5";

      ctx.lineWidth = 1.5;
      drawRoundedRect(
        x + 5,
        y + 5,
        cellSize - 10,
        cellSize - 10,
        compact ? 14 : 18,
        fill,
        "rgba(120,95,145,0.12)"
      );

      if (cell.value !== null) {
        ctx.font = `${Math.floor(cellSize * 0.46)}px ${EMOJI_FONT}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(state.symbols[cell.value], x + cellSize / 2, y + cellSize / 2 + 6);
      }

      if (isSelected) {
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#6ec5ff";
        drawRoundedRect(
          x + 5,
          y + 5,
          cellSize - 10,
          cellSize - 10,
          compact ? 14 : 18,
          null,
          "#6ec5ff"
        );
      }

      state.cellRects[row][col] = { x, y, width: cellSize, height: cellSize };
    }
  }

  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(91,66,106,0.16)";
  for (let i = 0; i <= state.gridSize; i += 1) {
    const offset = boardY + i * cellSize;
    ctx.beginPath();
    ctx.moveTo(boardX, offset);
    ctx.lineTo(boardX + boardSize, offset);
    ctx.stroke();

    const xOffset = boardX + i * cellSize;
    ctx.beginPath();
    ctx.moveTo(xOffset, boardY);
    ctx.lineTo(xOffset, boardY + boardSize);
    ctx.stroke();
  }

  const panelX = compact ? 24 : 540;
  const panelY = compact ? boardY + boardSize + 34 : 166;
  const panelWidth = compact ? width - 48 : 260;
  const panelHeight = compact ? 360 : 384;
  drawRoundedRect(panelX, panelY, panelWidth, panelHeight, compact ? 24 : 28, "rgba(255,255,255,0.68)", null);

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#5b426a";
  ctx.font = compact ? `700 24px ${UI_FONT}` : `700 28px ${UI_FONT}`;
  ctx.fillText(currentTheme().trayTitle, panelX + 26, panelY + 42);
  ctx.font = compact ? `600 16px ${UI_FONT}` : `600 18px ${UI_FONT}`;
  ctx.fillStyle = "#8e7194";
  const paletteHint = state.selectedCell
    ? currentTheme().filteredText
    : currentTheme().selectFirstText;
  ctx.fillText(paletteHint, panelX + 26, panelY + 72);

  state.paletteRects = [];
  const paletteOptions = getPaletteOptions();
  const paletteColumns = compact ? 4 : 2;
  const paletteGap = compact ? 10 : 14;
  const paletteStartY = panelY + 102;
  const paletteSize = compact
    ? Math.floor((panelWidth - 40 - paletteGap * (paletteColumns - 1)) / paletteColumns)
    : 86;
  paletteOptions.forEach((item, itemIndex) => {
    const col = itemIndex % paletteColumns;
    const row = Math.floor(itemIndex / paletteColumns);
    const itemX = panelX + 20 + col * (paletteSize + paletteGap);
    const itemY = paletteStartY + row * (paletteSize + paletteGap);
    const isActive = item.active;
    const enabled = item.enabled;
    drawRoundedRect(
      itemX,
      itemY,
      paletteSize,
      paletteSize,
      compact ? 18 : 22,
      !enabled
        ? "rgba(240,236,242,0.65)"
        : isActive
          ? "rgba(110,197,255,0.22)"
          : "rgba(255,255,255,0.8)",
      isActive ? "#6ec5ff" : "rgba(120,95,145,0.08)"
    );

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (item.type === "animal") {
      ctx.font = `${compact ? 34 : 48}px ${EMOJI_FONT}`;
      ctx.fillStyle = enabled ? "#5b426a" : "rgba(91,66,106,0.35)";
      ctx.fillText(item.animal, itemX + paletteSize / 2, itemY + paletteSize / 2 + 3);
    } else {
      ctx.font = `${compact ? 30 : 42}px ${EMOJI_FONT}`;
      ctx.fillStyle = enabled ? "#5b426a" : "rgba(91,66,106,0.35)";
      ctx.fillText(item.label, itemX + paletteSize / 2, itemY + paletteSize / 2 + 2);
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    state.paletteRects.push({
      x: itemX,
      y: itemY,
      width: paletteSize,
      height: paletteSize,
      item,
    });
  });

  const paletteRows = Math.ceil(paletteOptions.length / paletteColumns);
  const paletteBottom = paletteStartY + paletteRows * paletteSize + (paletteRows - 1) * paletteGap;
  const statusHeight = compact ? 62 : 72;
  const statusY = compact ? panelY + panelHeight - 102 : Math.max(panelY + 290, paletteBottom + 18);
  drawRoundedRect(panelX + 20, statusY, panelWidth - 40, statusHeight, 20, "rgba(255,226,160,0.72)", null);
  ctx.font = compact ? `700 17px ${UI_FONT}` : `700 19px ${UI_FONT}`;
  ctx.fillStyle = "#7a4a37";
  drawWrappedText(state.status, panelX + 30, statusY + 20, panelWidth - 60, 16);

  const progress = state.puzzle.flat().filter((cell) => cell.value !== null).length;
  const total = state.gridSize * state.gridSize;
  const progressY = compact ? panelY + panelHeight - 30 : Math.min(panelY + panelHeight - 30, statusY + statusHeight + 14);
  drawRoundedRect(panelX + 20, progressY, panelWidth - 40, 22, 11, "rgba(255,255,255,0.8)", null);
  drawRoundedRect(
    panelX + 20,
    progressY,
    ((panelWidth - 40) * progress) / total,
    22,
    11,
    "rgba(126,217,183,0.92)",
    null
  );

  ctx.font = `700 18px ${UI_FONT}`;
  ctx.fillStyle = "#5b426a";
  ctx.fillText(`进度 ${progress}/${total}`, panelX + panelWidth / 2 - 28, progressY + 19);

  state.uiRects.board = { x: boardX, y: boardY, width: boardSize, height: boardSize };
}

function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

function getCanvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = state.layout.width / rect.width;
  const scaleY = state.layout.height / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

canvas.addEventListener("click", (event) => {
  const { x, y } = getCanvasPoint(event);

  for (const item of state.paletteRects) {
    if (pointInRect(x, y, item)) {
      if (!item.item.enabled) {
        state.status = state.selectedCell ? currentTheme().impossibleText : currentTheme().selectFirstText;
        render();
        return;
      }
      if (item.item.type === "clear") {
        eraseSelectedCell();
        return;
      }
      state.selectedAnimalIndex = item.item.index;
      state.status = currentTheme().selectedText(state.symbols[item.item.index]);
      placeSelectedAnimal();
      render();
      return;
    }
  }

  for (let row = 0; row < state.gridSize; row += 1) {
    for (let col = 0; col < state.gridSize; col += 1) {
      if (pointInRect(x, y, state.cellRects[row][col])) {
        selectCell(row, col);
        return;
      }
    }
  }
});

window.addEventListener("keydown", (event) => {
  if (event.key === "f" || event.key === "F") {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
    return;
  }

  if (event.key === "Escape" && document.fullscreenElement) {
    document.exitFullscreen?.();
    return;
  }

  const numeric = Number(event.key);
  if (numeric >= 1 && numeric <= state.gridSize) {
    state.selectedAnimalIndex = numeric - 1;
    state.status = currentTheme().keyboardText(state.symbols[state.selectedAnimalIndex]);
    if (state.selectedCell) {
      const options = getAvailableValuesForCell(state.selectedCell.row, state.selectedCell.col);
      if (!options.has(state.selectedAnimalIndex)) {
        state.status = currentTheme().impossibleText;
        render();
        return;
      }
      placeSelectedAnimal();
      return;
    }
    render();
    return;
  }

  if ((event.key === "Backspace" || event.key === "Delete") && state.selectedCell) {
    eraseSelectedCell();
  }
});

document.getElementById("new-game-btn").addEventListener("click", () => {
  setDifficulty(state.gridSize);
});

document.getElementById("hint-btn").addEventListener("click", () => {
  giveHint();
});

document.getElementById("erase-btn").addEventListener("click", () => {
  eraseSelectedCell();
});

document.querySelectorAll(".mode-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    setDifficulty(btn.dataset.size);
  });
});

document.querySelectorAll(".theme-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    setTheme(btn.dataset.theme);
  });
});

function gameStateSnapshot() {
  return {
    mode: state.mode,
    theme: state.theme,
    difficulty: `${state.gridSize}x${state.gridSize}`,
    coordinateSystem: "origin top-left, x right, y down",
    selectedCell: state.selectedCell,
    selectedAnimal:
      state.selectedAnimalIndex === null ? null : state.symbols[state.selectedAnimalIndex],
    availableOptions:
      state.selectedCell &&
      !state.puzzle[state.selectedCell.row][state.selectedCell.col].fixed
        ? [...getAvailableValuesForCell(state.selectedCell.row, state.selectedCell.col)].map(
            (index) => state.symbols[index]
          )
        : [],
    status: state.status,
    solved: state.solved,
    invalidCells: [...state.invalidCells],
    board: state.puzzle.map((row) =>
      row.map((cell) => ({
        animal: cell.value === null ? null : state.symbols[cell.value],
        fixed: cell.fixed,
      }))
    ),
    palette: state.symbols,
  };
}

window.render_game_to_text = () => JSON.stringify(gameStateSnapshot());
window.advanceTime = () => {
  render();
};

window.addEventListener("resize", render);
window.addEventListener("fullscreenchange", render);

async function initializeGame() {
  syncThemeButtons();
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }
  setDifficulty(3);
}

initializeGame();
