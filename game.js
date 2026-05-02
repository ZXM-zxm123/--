const LEVEL_CONFIGS = [
  { gridSize: 4, pairCount: 8, timeLimit: 60, moveLimit: 50 },
  { gridSize: 4, pairCount: 10, timeLimit: 70, moveLimit: 55 },
  { gridSize: 6, pairCount: 18, timeLimit: 90, moveLimit: 70 },
  { gridSize: 6, pairCount: 20, timeLimit: 100, moveLimit: 75 },
  { gridSize: 8, pairCount: 32, timeLimit: 120, moveLimit: 100 },
];

const THEMES = {
  forest: {
    name: 'forest',
    symbols: ['🐻', '🐼', '🦊', '🐨', '🦁', '🐯', '🐮', '🐷', '🐸', '🐵', '🐔', '🐧', '🐦', '🦉', '🐝', '🦋'],
  },
  ocean: {
    name: 'ocean',
    symbols: ['🐙', '🦑', '🦐', '🦞', '🐠', '🐟', '🐬', '🦈', '🐋', '🦀', '🐢', '🐳', '🦑', '🐙', '🦐', '🐠'],
  },
  space: {
    name: 'space',
    symbols: ['🚀', '🌟', '🌙', '⭐', '🛸', '👽', '🌍', '🌞', '🌌', '🪐', '⚡', '🌠', '🔭', '🚀', '🌟', '👽'],
  },
};

const STORAGE_KEY = 'crazy-matching-records';

class Game {
  constructor() {
    this.state = this.createInitialState();
    this.flippedCards = [];
    this.isProcessing = false;
    this.timerInterval = null;
    this.obstacleInterval = null;
    this.visionTimeout = null;
    this.transientVisionFlipped = [];
  }

  createInitialState() {
    return {
      level: 1,
      score: 0,
      time: LEVEL_CONFIGS[0].timeLimit,
      moves: 0,
      combo: 0,
      cards: [],
      isPlaying: false,
      isPaused: false,
      mode: 'time',
      maxMoves: LEVEL_CONFIGS[0].moveLimit,
      powerUps: {
        shuffle: 3,
        vision: 2,
        time: 2,
      },
      obstacles: {
        timeBlackhole: false,
        memoryFog: false,
      },
    };
  }

  getState() {
    return { ...this.state };
  }

  startGame(level = 1) {
    const config = LEVEL_CONFIGS[level - 1];
    this.state = {
      ...this.createInitialState(),
      level,
      time: config.timeLimit,
      maxMoves: config.moveLimit,
      cards: this.createCards(config.pairCount),
      isPlaying: true,
    };
    this.flippedCards = [];
    this.startTimer();
    this.startObstacleTimer();
  }

  createCards(pairCount) {
    const theme = THEMES[this.getCurrentTheme()];
    const symbols = theme.symbols.slice(0, pairCount);
    const cards = [];
    
    symbols.forEach((symbol, index) => {
      cards.push(
        { id: index * 2, pairId: index, symbol, isFlipped: false, isMatched: false },
        { id: index * 2 + 1, pairId: index, symbol, isFlipped: false, isMatched: false }
      );
    });
    
    return this.shuffleCards(cards);
  }

  shuffleCards(cards) {
    const shuffled = [...cards];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  flipCard(cardId) {
    if (!this.state.isPlaying || this.isProcessing) return;
    
    const card = this.state.cards.find(c => c.id === cardId);
    if (!card || card.isFlipped || card.isMatched) return;

    card.isFlipped = true;
    this.flippedCards.push(card);
    
    if (this.state.obstacles.timeBlackhole) {
      this.state.time = Math.max(0, this.state.time - 2);
    }

    if (this.flippedCards.length === 2) {
      this.state.moves++;
      this.checkMatch();
    }
  }

  checkMatch() {
    this.isProcessing = true;
    const [card1, card2] = this.flippedCards;

    if (card1.pairId === card2.pairId) {
      card1.isMatched = true;
      card2.isMatched = true;
      
      this.state.combo++;
      let points = 100;
      if (this.state.combo >= 3) {
        points += (this.state.combo - 2) * 50;
      }
      this.state.score += points;
      
      this.flippedCards = [];
      this.isProcessing = false;
      
      if (this.checkWin()) {
        this.endGame(true);
      }
    } else {
      this.state.combo = 0;
      setTimeout(() => {
        card1.isFlipped = false;
        card2.isFlipped = false;
        this.flippedCards = [];
        this.isProcessing = false;
        
        if (this.state.mode === 'moves' && this.state.moves >= this.state.maxMoves) {
          this.endGame(false);
        }
      }, 1000);
    }
  }

  checkWin() {
    return this.state.cards.every(card => card.isMatched);
  }

  startTimer() {
    this.stopTimer();
    this.timerInterval = setInterval(() => {
      if (!this.state.isPlaying || this.state.isPaused) return;
      
      this.state.time--;
      
      if (this.state.time <= 0) {
        this.endGame(false);
      }
    }, 1000);
  }

  stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  startObstacleTimer() {
    this.stopObstacleTimer();
    this.obstacleInterval = setInterval(() => {
      if (!this.state.isPlaying || this.state.isPaused) return;
      
      if (Math.random() < 0.1) {
        this.triggerObstacle();
      }
    }, 5000);
  }

  stopObstacleTimer() {
    if (this.obstacleInterval) {
      clearInterval(this.obstacleInterval);
      this.obstacleInterval = null;
    }
  }

  triggerObstacle() {
    const obstacles = ['timeBlackhole', 'memoryFog'];
    const obstacle = obstacles[Math.floor(Math.random() * obstacles.length)];
    
    this.state.obstacles[obstacle] = true;
    
    if (obstacle === 'memoryFog') {
      setTimeout(() => {
        this.state.obstacles.memoryFog = false;
      }, 3000);
    } else {
      setTimeout(() => {
        this.state.obstacles.timeBlackhole = false;
      }, 10000);
    }
    
    return obstacle;
  }

  usePowerUp(type) {
    if (!this.state.isPlaying || this.state.powerUps[type] <= 0) return;

    this.state.powerUps[type]--;
    
    switch (type) {
      case 'shuffle':
        const matchedCards = [];
        const unmatchedCards = [];
        this.state.cards.forEach(c => {
          if (c.isMatched) {
            matchedCards.push(c);
          } else {
            unmatchedCards.push(c);
          }
        });
        
        if (unmatchedCards.length % 2 !== 0) {
          break;
        }
        
        const shuffledUnmatched = this.shuffleCards(unmatchedCards);
        
        const newCards = [];
        let shuffledIndex = 0;
        this.state.cards.forEach((originalCard, index) => {
          if (originalCard.isMatched) {
            newCards.push(originalCard);
          } else {
            newCards.push(shuffledUnmatched[shuffledIndex++]);
          }
        });
        
        this.state.cards = newCards;
        break;
        
      case 'vision':
        if (this.visionTimeout) {
          clearTimeout(this.visionTimeout);
          this.transientVisionFlipped.forEach(card => {
            if (!card.isMatched) {
              card.isFlipped = false;
            }
          });
          this.transientVisionFlipped = [];
        }
        
        this.state.cards.forEach(c => {
          if (!c.isMatched && !c.isFlipped) {
            c.isFlipped = true;
            this.transientVisionFlipped.push(c);
          }
        });
        
        this.visionTimeout = setTimeout(() => {
          this.transientVisionFlipped.forEach(card => {
            if (!card.isMatched) {
              card.isFlipped = false;
            }
          });
          this.transientVisionFlipped = [];
        }, 3000);
        break;
        
      case 'time':
        this.state.time += 30;
        break;
    }
  }

  endGame(won) {
    this.state.isPlaying = false;
    this.stopTimer();
    this.stopObstacleTimer();
    
    if (won) {
      this.saveRecord();
    }
  }

  saveRecord() {
    const records = this.loadRecords();
    const currentTime = LEVEL_CONFIGS[this.state.level - 1].timeLimit - this.state.time;
    
    if (!records[this.state.level] || currentTime < records[this.state.level]) {
      records[this.state.level] = currentTime;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    }
  }

  loadRecords() {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : {};
  }

  getCurrentTheme() {
    const saved = localStorage.getItem('theme');
    return saved || 'forest';
  }

  setTheme(theme) {
    if (THEMES[theme]) {
      localStorage.setItem('theme', theme);
    }
  }

  toggleMode() {
    this.state.mode = this.state.mode === 'time' ? 'moves' : 'time';
  }

  reset() {
    this.stopTimer();
    this.stopObstacleTimer();
    this.state = this.createInitialState();
    this.flippedCards = [];
  }
}

const game = new Game();

const elements = {
  level: document.getElementById('level'),
  score: document.getElementById('score'),
  time: document.getElementById('time'),
  moves: document.getElementById('moves'),
  combo: document.getElementById('combo'),
  gameBoard: document.getElementById('game-board'),
  startBtn: document.getElementById('start-btn'),
  restartBtn: document.getElementById('restart-btn'),
  modeBtn: document.getElementById('mode-btn'),
  shuffleBtn: document.getElementById('shuffle-btn'),
  visionBtn: document.getElementById('vision-btn'),
  timeBtn: document.getElementById('time-btn'),
  shuffleCount: document.getElementById('shuffle-count'),
  visionCount: document.getElementById('vision-count'),
  timeCount: document.getElementById('time-count'),
  modalOverlay: document.getElementById('modal-overlay'),
  modalTitle: document.getElementById('modal-title'),
  modalMessage: document.getElementById('modal-message'),
  modalNext: document.getElementById('modal-next'),
  modalRetry: document.getElementById('modal-retry'),
  modalHome: document.getElementById('modal-home'),
  finalScore: document.getElementById('final-score'),
  finalMoves: document.getElementById('final-moves'),
  finalTime: document.getElementById('final-time'),
  obstacleAlert: document.getElementById('obstacle-alert'),
  obstacleMessage: document.getElementById('obstacle-message'),
};

let updateInterval = null;

function init() {
  loadTheme();
  loadRecords();
  setupEventListeners();
}

function loadTheme() {
  const theme = game.getCurrentTheme();
  document.body.className = theme;
}

function loadRecords() {
  const records = game.loadRecords();
  for (let i = 1; i <= 5; i++) {
    const recordEl = document.getElementById(`record-${i}`);
    if (records[i]) {
      recordEl.textContent = formatTime(records[i]);
    }
  }
}

function setupEventListeners() {
  document.querySelectorAll('.theme-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const theme = e.target.dataset.theme || 'forest';
      game.setTheme(theme);
      document.body.className = theme;
    });
  });

  elements.startBtn.addEventListener('click', () => {
    game.startGame(parseInt(elements.level.textContent || '1'));
    elements.startBtn.textContent = '继续游戏';
  });

  elements.restartBtn.addEventListener('click', () => {
    game.reset();
    elements.startBtn.textContent = '开始游戏';
    render();
    hideModal();
  });

  elements.modeBtn.addEventListener('click', () => {
    game.toggleMode();
    const state = game.getState();
    elements.modeBtn.textContent = state.mode === 'time' ? '限时模式' : '步数模式';
  });

  elements.shuffleBtn.addEventListener('click', () => {
    game.usePowerUp('shuffle');
  });

  elements.visionBtn.addEventListener('click', () => {
    game.usePowerUp('vision');
  });

  elements.timeBtn.addEventListener('click', () => {
    game.usePowerUp('time');
  });

  elements.modalNext.addEventListener('click', () => {
    const state = game.getState();
    if (state.level < 5) {
      game.startGame(state.level + 1);
      hideModal();
    }
  });

  elements.modalRetry.addEventListener('click', () => {
    const state = game.getState();
    game.startGame(state.level);
    hideModal();
  });

  elements.modalHome.addEventListener('click', () => {
    game.reset();
    elements.level.textContent = '1';
    elements.startBtn.textContent = '开始游戏';
    render();
    hideModal();
  });
}

function startUpdateLoop() {
  if (updateInterval) clearInterval(updateInterval);
  updateInterval = setInterval(() => {
    const state = game.getState();
    
    if (!state.isPlaying && state.cards.length > 0) {
      const won = state.cards.every(c => c.isMatched);
      showModal(won);
      return;
    }
    
    render();
  }, 100);
}

function render() {
  const state = game.getState();
  
  elements.level.textContent = state.level.toString();
  elements.score.textContent = state.score.toString();
  elements.time.textContent = state.time.toString();
  elements.moves.textContent = state.moves.toString();
  elements.combo.textContent = state.combo.toString();
  
  updateTimerClass(state.time);
  updatePowerUpCounts(state.powerUps);
  renderGameBoard(state);
  updateObstacleAlert(state.obstacles);
  
  if (!state.isPlaying) {
    startUpdateLoop();
  }
}

function updateTimerClass(time) {
  elements.time.classList.remove('warning', 'danger');
  if (time <= 10) {
    elements.time.classList.add('danger');
  } else if (time <= 30) {
    elements.time.classList.add('warning');
  }
}

function updatePowerUpCounts(powerUps) {
  elements.shuffleCount.textContent = powerUps.shuffle.toString();
  elements.visionCount.textContent = powerUps.vision.toString();
  elements.timeCount.textContent = powerUps.time.toString();
  
  elements.shuffleBtn.disabled = powerUps.shuffle <= 0;
  elements.visionBtn.disabled = powerUps.vision <= 0;
  elements.timeBtn.disabled = powerUps.time <= 0;
}

function renderGameBoard(state) {
  const gridSize = LEVEL_CONFIGS[state.level - 1]?.gridSize || 4;
  elements.gameBoard.className = `game-board grid-${gridSize}x${gridSize}`;
  
  elements.gameBoard.innerHTML = state.cards.map(card => {
    const mystery = state.cards.some(c => !c.isMatched && !c.isFlipped) && 
                    !card.isFlipped && !card.isMatched;
    return `
      <div class="card ${card.isFlipped || card.isMatched ? 'flipped' : ''} ${card.isMatched ? 'matched' : ''} ${mystery ? 'mystery' : ''}" data-card-id="${card.id}">
        <div class="card-inner">
          <div class="card-front">${card.isFlipped || card.isMatched ? card.symbol : '❓'}</div>
          <div class="card-back">🎴</div>
        </div>
      </div>
    `;
  }).join('');

  elements.gameBoard.querySelectorAll('.card').forEach(cardEl => {
    cardEl.addEventListener('click', (e) => {
      const cardId = parseInt(e.currentTarget.dataset.cardId || '0');
      game.flipCard(cardId);
    });
  });
}

function updateObstacleAlert(obstacles) {
  if (obstacles.timeBlackhole) {
    showObstacleAlert('🕳️ 时间黑洞! 翻牌额外-2秒');
  } else if (obstacles.memoryFog) {
    showObstacleAlert('🌫️ 记忆迷雾!');
  } else {
    hideObstacleAlert();
  }
}

function showObstacleAlert(message) {
  elements.obstacleMessage.textContent = message;
  elements.obstacleAlert.style.display = 'block';
}

function hideObstacleAlert() {
  elements.obstacleAlert.style.display = 'none';
}

function showModal(won) {
  const state = game.getState();
  const config = LEVEL_CONFIGS[state.level - 1];
  const elapsedTime = config.timeLimit - state.time;
  
  elements.modalTitle.textContent = won ? '🎉 恭喜通关!' : '😢 游戏结束';
  elements.modalMessage.textContent = won 
    ? `你成功完成了第 ${state.level} 关!`
    : state.time <= 0 ? '时间耗尽!' : '步数用尽!';
  
  elements.finalScore.textContent = state.score.toString();
  elements.finalMoves.textContent = state.moves.toString();
  elements.finalTime.textContent = formatTime(elapsedTime);
  
  elements.modalNext.style.display = won && state.level < 5 ? 'inline-block' : 'none';
  
  elements.modalOverlay.style.display = 'flex';
}

function hideModal() {
  elements.modalOverlay.style.display = 'none';
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

init();
render();
startUpdateLoop();
