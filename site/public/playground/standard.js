// One menu group per chapter. Only self-contained, single-file programs
// belong here. The short names select a full source, with no stdin file.
export const standard = {
  'std-http': {
    title: ['Web pages and HTTP', 'Web ページと HTTP'],
    programs: {
      hello: ['Web application', 'Web アプリケーション'],
      menu: ['Escape HTML', 'HTML のエスケープ'],
      site: ['Web page', 'Web ページ']
    }
  },
  'std-option': {
    title: ['Options and results', 'option と result'],
    programs: {
      parts: ['Split a time', '時刻を分ける'],
      default: ['Default minutes', '分の既定値'],
      hour: ['Read an hour', '時を読み取る'],
      clock: ['Parse a time', '時刻を読み取る'],
      forgotten: ['Repair a missing case', '書き忘れた分岐を直す']
    }
  },
  'std-list': {
    title: ['Slices and lists', 'スライスとリスト'],
    programs: {
      week: ['Sums of slices', 'スライスの合計'],
      days: ['Find a day off', '休日を探す'],
      pay: ['Map hours to pay', '勤務時間を賃金に換算する'],
      best: ['Top three days', '賃金の上位 3 日'],
      twice: ['Repair a moved list', 'ムーブ後の使用を直す']
    }
  },
  'std-map': {
    title: ['Maps and sets', 'マップと集合'],
    programs: {
      prices: ['Look up a price', '価格を調べる'],
      words: ['Count words', '単語を数える'],
      common: ['Most frequent words', '出現回数の多い単語'],
      leaders: ['Keep the top two words', '上位 2 語を残す'],
      new: ['Find new words', '新しい単語を探す']
    }
  },
  'std-text': {
    title: ['Texts', 'テキスト'],
    programs: {
      sheet: ['Read a time sheet', '勤務表を読む'],
      total: ['Total the hours', '勤務時間の合計'],
      table: ['Align columns', '表の列をそろえる'],
      names: ['Join names', '名前をつなぐ']
    }
  },
  'std-number': {
    title: ['Numbers, money and time', '数，金額，日付と時刻'],
    programs: {
      minutes: ['Hours and minutes', '時間と分'],
      room: ['Checked addition', '加算の範囲を調べる'],
      tax: ['Decimal numbers', '十進数の計算'],
      due: ['Payment date', '支払期限'],
      flight: ['Flight duration', '飛行時間']
    }
  },
  'std-test': {
    title: ['Tests', 'テスト'],
    programs: {
      plural: ['Test plurals', '複数形のテスト'],
      boxes: ['A failing expectation', '期待値との違い'],
      refuse: ['Expect a refusal', '失敗を確かめる'],
      midpoint: ['Check integer limits', '整数の境界を確かめる'],
      gaps: ['Find an untested case', '未検査の分岐を探す']
    }
  },
  'std-regex': {
    title: ['Regular expressions', '正規表現'],
    programs: {
      dates: ['Find dates', '日付を探す'],
      codes: ['Check order numbers', '注文番号の検査'],
      clocks: ['Capture hours and minutes', '時と分の取り出し'],
      german: ['Rewrite dates', '日付の書き換え'],
      cut: ['Split a list', 'リストを分ける'],
      form: ['Check a pattern', 'パターンの検査']
    }
  }
}
