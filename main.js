// === ИЛЛЮЗИЯ КОНТРОЛЯ ===

// Настройки
var NUM_ROUNDS = 20;
var TOKENS = ["Красный", "Синий", "Зелёный", "Жёлтый", "Фиолетовый", "Чёрный"];
var STAKES = [0, 2, 5];
var WIN_CHANCE = 1/6;

// Условия
var agency = Math.random() < 0.5 ? "choice" : "assigned";
var framing = Math.random() < 0.5 ? "skill" : "chance";

// --------------------
// 1. Экран согласия
// --------------------
var consent = {
  type: "html-button-response",
  stimulus: "<h3>Информированное согласие</h3>" +
            "<p>Вы приглашены принять участие в исследовании принятия решений. " +
            "Участие добровольное, вы можете прекратить его в любой момент. " +
            "Эксперимент займёт ~5 минут. Данные анонимны.</p>",
  choices: ["Согласен(а) участвовать"]
};

// --------------------
// 2. Инструкция
// --------------------
var instructions = {
  type: "html-button-response",
  stimulus: function() {
    var text = "<h3>Инструкция</h3>";
    text += framing === "skill"
      ? "<p>Некоторые участники считают, что их выбор токена может повлиять на исход.</p>"
      : "<p>Результаты полностью случайны и не зависят от выбора участника.</p>";

    text += agency === "choice"
      ? "<p>Вы будете сами выбирать токен в каждом раунде.</p>"
      : "<p>Компьютер будет назначать токен случайным образом.</p>";

    text += "<p>Нажмите кнопку, чтобы начать игру.</p>";
    return text;
  },
  choices: ["Начать"]
};

// --------------------
// 3. Функция раунда
// --------------------
function makeRound(roundNum) {
  var assigned_token = null;

  var chooseToken = {
    type: "html-button-response",
    stimulus: function() {
      if (agency === "choice") {
        return "<h3>Раунд " + roundNum + " из " + NUM_ROUNDS + "</h3><p>Выберите токен:</p>";
      } else {
        assigned_token = TOKENS[Math.floor(Math.random() * TOKENS.length)];
        return "<h3>Раунд " + roundNum + " из " + NUM_ROUNDS + "</h3>" +
               "<p>Компьютер выбрал токен: <strong>" + assigned_token + "</strong></p>" +
               "<p>Нажмите далее.</p>";
      }
    },
    choices: agency === "choice" ? TOKENS : ["Далее"],
    on_finish: function(data) {
      data.chosen_token = agency === "choice" ? TOKENS[data.response] : assigned_token;
      data.stage = "token";
      data.round = roundNum;
    }
  };

  var chooseStake = {
    type: "html-button-response",
    stimulus: "<p>Сколько очков вы ставите?</p>",
    choices: STAKES.map(String),
    on_finish: function(data) {
      data.stake = STAKES[data.response];
      data.stage = "stake";
      data.round = roundNum;
    }
  };

  var showResult = {
    type: "html-button-response",
    stimulus: function() {
      var win = Math.random() < WIN_CHANCE ? 1 : 0;
      jsPsych.data.addProperties({ current_win: win }); // временно сохраняем win
      return win ? "<h3>🎉 Вы выиграли!</h3>" : "<h3>😞 Вы проиграли.</h3>";
    },
    choices: ["Далее"],
    on_finish: function(data) {
      // Берём win из временной переменной
      data.win = jsPsych.data.get().last(1).values()[0].current_win;
      data.stage = "result";
      data.round = roundNum;
    }
  };

  var rating = {
    type: "survey-likert",
    questions: [
      {prompt: "Насколько вы чувствуете контроль над результатом?", labels: ["0","20","40","60","80","100"], required: true},
      {prompt: "Какова вероятность выиграть в следующем раунде?", labels: ["0%","20%","40%","60%","80%","100%"], required: true}
    ],
    on_finish: function(data){
      var tokenTrial = jsPsych.data.get().filter({round: roundNum, stage: "token"}).values()[0];
      var stakeTrial = jsPsych.data.get().filter({round: roundNum, stage: "stake"}).values()[0];
      var resultTrial = jsPsych.data.get().filter({round: roundNum, stage: "result"}).values()[0];
data.round = roundNum;
      data.token = tokenTrial.chosen_token;
      data.stake = stakeTrial.stake;
      data.win = resultTrial.win;
      data.control = data.response.Q0;
      data.expectancy = data.response.Q1;
      data.stage = "rating";
    }
  };

  return [chooseToken, chooseStake, showResult, rating];
}

// --------------------
// 4. Таймлайн
// --------------------
var timeline = [consent, instructions];

for (var i = 1; i <= NUM_ROUNDS; i++) {
  timeline = timeline.concat(makeRound(i));
}

timeline.push({
  type: "html-button-response",
  stimulus: "<h3>Спасибо за участие!</h3><p>Ваши данные сохранены автоматически.</p>",
  choices: ["Завершить"]
});

// --------------------
// 5. Запуск
// --------------------
jsPsych.init({
  display_element: 'jspsych-target',
  timeline: timeline,
  on_finish: function() {
    // Берём только rating trials
    let ratingTrials = jsPsych.data.get().filter({stage: "rating"}).values();

    let csv = "round,token,stake,win,control,expectancy\n";
    ratingTrials.forEach(t => {
      csv += [t.round, t.token, t.stake, t.win, t.control, t.expectancy].join(",") + "\n";
    });

    // Сохраняем CSV
    var blob = new Blob([csv], {type: "text/csv;charset=utf-8;"});
    var link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "illusion_final.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
});