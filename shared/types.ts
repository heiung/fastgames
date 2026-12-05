export type GameType =
  | 'tictactoe'
  | 'chess'
  | 'xiangqi'
  | 'othello'
  | 'oanquan'
  | 'connectfour'
  | 'go'
  | 'battleship'
  | 'monopoly'
  | 'cangua'
  | 'uno'
  | 'explodingkittens'
  | 'dominoes'
  | 'splendor'
  | 'catan'
  | 'werewolf'
  | 'codenames'
  | 'spyfall'
  | 'avalon';

export const ALL_GAME_TYPES: GameType[] = [
  'tictactoe',
  'chess',
  'xiangqi',
  'othello',
  'oanquan',
  'connectfour',
  'go',
  'battleship',
  'monopoly',
  'cangua',
  'uno',
  'explodingkittens',
  'dominoes',
  'splendor',
  'catan',
  'werewolf',
  'codenames',
  'spyfall',
  'avalon',
];

export type GameCategory = 'strategy' | 'family' | 'euro' | 'party';
export type GameDimension = '2D' | '3D' | '3D / 2D';
export type PlayMode = 'ai' | 'friends';
export type RoomPhase = 'WAITING' | 'PLAYING' | 'FINISHED';
export type ChatChannel = 'ALL' | 'WOLF' | 'GHOST';
export type AIDifficulty = 'easy' | 'medium' | 'hard';
export type TicTacToeBoardSize = 3 | 25;
export type GoBoardSize = 9 | 13 | 19;

export interface EngineSeat {
  seatIndex: number;
  playerId: string;
  name: string;
  color: string;
  isBot?: boolean;
}

export interface GameCatalogItem {
  id: GameType;
  category: GameCategory;
  roomPrefix: string;
  name: string;
  englishName: string;
  dimension: GameDimension;
  supportsAI: boolean;
  supportsFriends: boolean;
  minPlayers: number;
  maxPlayers: number;
  supportsChat: boolean;
  supportsVoice: boolean;
  tagline: string;
  rulesSummary: string[];
  accentColor: string;
}

export const GAME_CATALOG: Record<GameType, GameCatalogItem> = {
  tictactoe: {
    id: 'tictactoe',
    category: 'strategy',
    roomPrefix: 'TT',
    name: 'Cờ Ca-rô 3×3 & 25×25 (Tic-Tac-Toe)',
    englishName: 'Tic-Tac-Toe',
    dimension: '3D / 2D',
    supportsAI: true,
    supportsFriends: true,
    minPlayers: 2,
    maxPlayers: 2,
    supportsChat: false,
    supportsVoice: false,
    tagline: 'Đối kháng 2 người: Chọn bàn 3×3 cổ điển (3 nước) hoặc Cờ Ca-rô 25×25 (5 nước thắng).',
    rulesSummary: [
      'Đúng 2 người chơi (X và O) với 2 chế độ bàn cờ: 3×3 cổ điển (3 ký hiệu liên tiếp thắng) hoặc Cờ Ca-rô 25×25 (625 ô, 5 ký hiệu liên tiếp thắng).',
      'Ván đầu X đi trước; các ván đấu lại tự động đổi lượt đi trước giữa X và O. Mỗi lượt đánh cố định vào 1 ô trống.',
      'Chế độ 3×3 dùng AI Minimax toàn cây (bất bại ở mức Khó); chế độ 25×25 dùng AI chiến thuật Gomoku tự động công/thủ tức thì.',
    ],
    accentColor: '#10B981',
  },
  chess: {
    id: 'chess',
    category: 'strategy',
    roomPrefix: 'CH',
    name: 'Cờ Vua (Chess)',
    englishName: 'Chess',
    dimension: '3D / 2D',
    supportsAI: true,
    supportsFriends: true,
    minPlayers: 2,
    maxPlayers: 2,
    supportsChat: false,
    supportsVoice: false,
    tagline: 'Chuẩn luật FIDE quốc tế: Nhập thành, Bắt tốt qua đường, Phong cấp & Chiếu hết.',
    rulesSummary: [
      'Chuẩn FIDE: Đúng 2 người chơi, Trắng đi trước. Hỗ trợ đầy đủ Nhập thành (6 điều kiện FIDE), Bắt Tốt qua đường (En Passant) và Phong cấp Tốt.',
      'Tự động kiểm tra Chiếu, Chiếu bí (Checkmate) và đủ 5 luật Hòa FIDE: Thế pat (Stalemate), Lặp thế cờ 3 lần, Luật 50 nước, Không đủ lực lượng và Cầu hòa.',
      'Có thể đấu với AI Alpha-Beta hoặc mời bạn qua Room ID riêng (CH + 6 số).',
    ],
    accentColor: '#2563EB',
  },
  xiangqi: {
    id: 'xiangqi',
    category: 'strategy',
    roomPrefix: 'XQ',
    name: 'Cờ Tướng (Chinese Chess)',
    englishName: 'Chinese Chess',
    dimension: '3D / 2D',
    supportsAI: true,
    supportsFriends: true,
    minPlayers: 2,
    maxPlayers: 2,
    supportsChat: false,
    supportsVoice: false,
    tagline: 'Bàn cờ 9×10 chuẩn Việt Nam: Sông, Cung Tướng, Cản Mã, Chặn Tượng, Ngòi Pháo & Lộ Mặt Tướng.',
    rulesSummary: [
      'Chuẩn WXF & Việt Nam: Bàn 9×10 giao điểm, quân Đỏ đi trước. Tướng & Sĩ ở trong Cung 3×3; Tượng không qua Sông (bị chặn Mắt Tượng); Mã bị Cản chân; Pháo ăn qua đúng 1 Ngòi; Tốt qua Sông mới đi ngang và không đi lùi.',
      'Cấm Lộ Mặt Tướng và cấm Trường chiếu (chiếu lặp thế cờ 3 lần). Hết nước đi hợp lệ (Khốn Tướng) bị xử THUA.',
      'Hòa cờ khi hết quân tấn công (Xe, Pháo, Mã, Tốt), đủ 60 hiệp (120 nước) không ăn quân, lặp thế hợp lệ 3 lần hoặc Cầu hòa.',
    ],
    accentColor: '#DC2626',
  },
  othello: {
    id: 'othello',
    category: 'strategy',
    roomPrefix: 'OT',
    name: 'Cờ Lật 3D (Othello / Reversi)',
    englishName: 'Othello',
    dimension: '3D / 2D',
    supportsAI: true,
    supportsFriends: true,
    minPlayers: 2,
    maxPlayers: 2,
    supportsChat: false,
    supportsVoice: false,
    tagline: 'Chuẩn Liên đoàn WOF 8×8: Kẹp lật chuỗi quân 8 hướng, tự động mất lượt khi bí nước.',
    rulesSummary: [
      'Bàn 8×8 bắt đầu với 4 quân chéo ở tâm (d4 Trắng, e4 Đen, d5 Đen, e5 Trắng). Quân Đen luôn đi trước.',
      'Mỗi nước đi bắt buộc kẹp và lật ít nhất 1 quân đối thủ theo 8 hướng; nếu không có nước hợp lệ sẽ tự động nhường lượt.',
      'Ván đấu kết thúc khi đầy bàn hoặc cả 2 bên đều không thể đi; bên nhiều quân hơn giành chiến thắng.',
    ],
    accentColor: '#059669',
  },
  oanquan: {
    id: 'oanquan',
    category: 'strategy',
    roomPrefix: 'OA',
    name: 'Ô Ăn Quan 3D',
    englishName: 'O An Quan',
    dimension: '3D / 2D',
    supportsAI: true,
    supportsFriends: true,
    minPlayers: 2,
    maxPlayers: 2,
    supportsChat: false,
    supportsVoice: false,
    tagline: 'Chuẩn luật dân gian Việt Nam: Rải quân nối tiếp, Ăn liên hoàn, Vay dân & Hết Quan tàn dân.',
    rulesSummary: [
      '10 ô dân (5 sỏi/ô) và 2 ô Quan bán nguyệt (1 Quan = 10 điểm). Bốc 1 ô dân bên mình và chọn chiều rải trái/phải.',
      'Rải nối tiếp nếu ô kế tiếp có dân; gặp ô trống rồi đến ô có quân thì ăn toàn bộ (kể cả ăn liên hoàn cách ô).',
      'Khi 5 ô dân bên mình trống rỗng phải rải lại 5 quân (vay dân nếu thiếu). Hết sạch 2 ô Quan sẽ kéo dân về và tính điểm.',
    ],
    accentColor: '#B45309',
  },
  connectfour: {
    id: 'connectfour',
    category: 'strategy',
    roomPrefix: 'CF',
    name: 'Thả Đĩa 4 Hàng 3D (Connect Four)',
    englishName: 'Connect Four',
    dimension: '3D / 2D',
    supportsAI: true,
    supportsFriends: true,
    minPlayers: 2,
    maxPlayers: 2,
    supportsChat: false,
    supportsVoice: false,
    tagline: 'Chuẩn Hasbro 7×6: Thả đồng xu rơi trọng lực, nối đủ 4 đĩa liên tiếp ngang/dọc/chéo để thắng.',
    rulesSummary: [
      'Khung đứng 7 cột × 6 hàng. Mỗi lượt thả 1 đĩa màu Đỏ hoặc Vàng vào đỉnh cột còn trống.',
      'Đĩa rơi xuống ô trống thấp nhất của cột theo trọng lực. Ai nối được 4 đĩa liên tiếp theo ngang, dọc hoặc chéo thắng ngay.',
      'Hỗ trợ AI Alpha-Beta 3 cấp độ và tích lũy tỷ số luân phiên quyền đi trước qua từng ván.',
    ],
    accentColor: '#EAB308',
  },
  go: {
    id: 'go',
    category: 'strategy',
    roomPrefix: 'GO',
    name: 'Cờ Vây 3D (Go 9×9 · 13×13 · 19×19)',
    englishName: 'Go (Baduk)',
    dimension: '3D / 2D',
    supportsAI: true,
    supportsFriends: true,
    minPlayers: 2,
    maxPlayers: 2,
    supportsChat: false,
    supportsVoice: false,
    tagline: 'Chuẩn tính điểm Khu vực (Area Scoring): Khí, Ăn quân, Cấm tự sát, Luật Ko & Komi 6.5.',
    rulesSummary: [
      'Chọn bàn 9×9 (đánh nhanh), 13×13 hoặc 19×19 tiêu chuẩn. Quân Đen đi trước, quân Trắng nhận Komi +6.5 điểm.',
      'Hỗ trợ đầy đủ tính Khí (Liberties), ăn cụm quân hết khí, cấm nước tự sát (No-Suicide) và cấm lặp hình Ko (Superko).',
      'Khi 2 bên Bỏ lượt (Pass) liên tiếp, hệ thống tự động tính điểm Khu vực (Quân trên bàn + Lãnh thổ vây kín + Komi).',
    ],
    accentColor: '#0F172A',
  },
  battleship: {
    id: 'battleship',
    category: 'strategy',
    roomPrefix: 'BS',
    name: 'Bắn Tàu Chiến 3D (Battleship)',
    englishName: 'Battleship 3D',
    dimension: '3D / 2D',
    supportsAI: true,
    supportsFriends: true,
    minPlayers: 2,
    maxPlayers: 2,
    supportsChat: true,
    supportsVoice: true,
    tagline: 'Chuẩn hạm đội 5 tàu Hasbro trên lưới 10×10: Dàn trận bí mật, radar 3D & đánh chìm hạm đội địch.',
    rulesSummary: [
      'Mỗi bên bí mật bố trí đủ 5 chiến hạm chuẩn Hasbro (Sân bay 5, Thiết giáp 4, Tuần dương 3, Tàu ngầm 3, Khu trục 2 = 17 ô).',
      'Vị trí tàu được bảo mật tuyệt đối trên server; tàu đối thủ chỉ lộ diện hoàn toàn khi bị đánh chìm.',
      'Hai bên luân phiên khai hỏa tọa độ trên radar 3D; bên đánh chìm toàn bộ 5 tàu đối phương trước giành chiến thắng.',
    ],
    accentColor: '#0284C7',
  },
  monopoly: {
    id: 'monopoly',
    category: 'family',
    roomPrefix: 'MP',
    name: 'Cờ Tỷ Phú 3D (Monopoly)',
    englishName: 'Monopoly 3D',
    dimension: '3D',
    supportsAI: true,
    supportsFriends: true,
    minPlayers: 2,
    maxPlayers: 4,
    supportsChat: true,
    supportsVoice: true,
    tagline: 'Bàn cờ 3D sống động với nhà, khách sạn, xúc xắc vật lý, chat & đàm thoại trực tiếp.',
    rulesSummary: [
      'Chuẩn Hasbro: 2–4 người chơi, vốn $1,500, qua GO +$200. Bãi Đỗ Xe Miễn Phí là ô nghỉ $0; tung Đôi được đi tiếp, 3 Đôi liên tiếp vào Tù.',
      'Đủ bộ màu không thế chấp: nhân đôi tiền thuê đất trống và được xây/bán Nhà đều tay (4 Nhà → Khách sạn). Thế chấp nhận 50%, chuộc lại +10% lãi.',
      'Khi ở Tù vẫn được thu tiền thuê & quản lý tài sản; hết 3 lượt tù bắt buộc đóng $50. Phá sản thanh lý nhà 50% và chuyển tài sản + thẻ Ra Tù cho chủ nợ.',
    ],
    accentColor: '#D97706',
  },
  cangua: {
    id: 'cangua',
    category: 'family',
    roomPrefix: 'CN',
    name: 'Cờ Cá Ngựa 3D',
    englishName: 'Cờ Cá Ngựa 3D',
    dimension: '3D',
    supportsAI: true,
    supportsFriends: true,
    minPlayers: 2,
    maxPlayers: 4,
    supportsChat: true,
    supportsVoice: true,
    tagline: 'Chuẩn luật truyền thống Việt Nam 3D: Xuất quân 1-6/đôi, Đá ngựa, Thăng cấp bậc 1→6.',
    rulesSummary: [
      'Chuẩn Việt Nam (2 xúc xắc): 2–4 người chơi, di chuyển ngược chiều kim đồng hồ quanh 56 ô biên và 6 bậc Chuồng đích.',
      'Xuất quân khi tung Đôi (1-1..6-6) hoặc Nhất-Lục (1-6); tung Đôi được thưởng thêm 1 lượt (tối đa 2 lần liên tiếp).',
      'Cấm nhảy vượt qua đầu quân khác (Cản ngựa); dừng đúng ô địch sẽ Đá ngựa về chuồng. Dừng Cửa chuồng rồi vào thẳng bậc 1–6 (Thầu mạ) và xếp kín 4 ngựa ở bậc 3–4–5–6 để thắng.',
    ],
    accentColor: '#7C3AED',
  },
  uno: {
    id: 'uno',
    category: 'family',
    roomPrefix: 'UN',
    name: 'UNO Sắc Màu 3D',
    englishName: 'UNO 3D',
    dimension: '3D',
    supportsAI: true,
    supportsFriends: true,
    minPlayers: 2,
    maxPlayers: 6,
    supportsChat: true,
    supportsVoice: true,
    tagline: 'Chuẩn bộ bài 108 lá Mattel: Đảo chiều 3D, Hô UNO!, bắt lỗi +2 & Khiếu nại lá Đổi Màu +4.',
    rulesSummary: [
      'Bộ bài chuẩn 108 lá, chia 7 lá/người. Đánh bài trùng Màu, trùng Số/Ký hiệu hoặc lá Đổi màu (Wild / +4).',
      'Luật chuẩn 2 người: lá Đảo Chiều (Reverse) có tác dụng như Mất Lượt (Skip). Khi còn 1 lá phải hô UNO để tránh bị phạt +2.',
      'Hỗ trợ luật Khiếu nại (Challenge) lá +4 chuẩn Mattel: phạm luật người đánh rút 4, tố sai người tố rút 6.',
    ],
    accentColor: '#EF4444',
  },
  explodingkittens: {
    id: 'explodingkittens',
    category: 'family',
    roomPrefix: 'EK',
    name: 'Mèo Nổ 3D (Exploding Kittens)',
    englishName: 'Exploding Kittens 3D',
    dimension: '3D',
    supportsAI: true,
    supportsFriends: true,
    minPlayers: 2,
    maxPlayers: 5,
    supportsChat: true,
    supportsVoice: true,
    tagline: 'Chuẩn Original Edition: Gỡ bom & gài lại vị trí bí mật, Soi 3 lá, Tấn công chồng lượt & Chặn Nope!',
    rulesSummary: [
      'Mỗi người nhận 7 lá bài hành động/mèo + 1 lá Gỡ Bom (Defuse); cọc bài có (số người - 1) lá Mèo Nổ.',
      'Chơi bao nhiêu lá tùy thích (Skip, Attack cộng dồn lượt, See the Future soi 3 lá, Shuffle, Favor, Cặp Mèo trộm bài, Nope chặn ngược) rồi rút 1 lá kết thúc lượt.',
      'Bốc phải Mèo Nổ không có Gỡ Bom sẽ phát nổ bị loại; có Gỡ Bom sẽ bí mật nhét bom lại bất kỳ vị trí nào trong cọc bài.',
    ],
    accentColor: '#EA580C',
  },
  dominoes: {
    id: 'dominoes',
    category: 'family',
    roomPrefix: 'DM',
    name: 'Dominoes 3D',
    englishName: 'Dominoes 3D',
    dimension: '3D',
    supportsAI: true,
    supportsFriends: true,
    minPlayers: 2,
    maxPlayers: 4,
    supportsChat: true,
    supportsVoice: true,
    tagline: 'Chuẩn Double-Six 28 quân: Nối đuôi uốn lượn 3D, bốc Nọc khi bí nước & đếm nút khi khóa bàn.',
    rulesSummary: [
      'Bộ 28 quân chuẩn [0|0]..[6|6]; chia 7 quân (2 người) hoặc 5 quân (3–4 người), phần dư làm Nọc (Boneyard).',
      'Người giữ quân đôi lớn nhất đi trước. Lần lượt ghép quân khớp số chấm ở 1 trong 2 đầu chuỗi.',
      'Không có quân hợp lệ phải bốc Nọc (hoặc Bỏ lượt khi hết Nọc). Hết bài trước thắng ngay; nếu khóa bàn bên ít chấm nhất thắng.',
    ],
    accentColor: '#1E293B',
  },
  splendor: {
    id: 'splendor',
    category: 'euro',
    roomPrefix: 'SP',
    name: 'Đá Quý Hoàng Gia 3D (Splendor)',
    englishName: 'Splendor 3D',
    dimension: '3D',
    supportsAI: true,
    supportsFriends: true,
    minPlayers: 2,
    maxPlayers: 4,
    supportsChat: true,
    supportsVoice: true,
    tagline: 'Chuẩn Asmodee: Nhặt chip đá quý 3D, mua thẻ mỏ 3 cấp, đón Quý tộc & cán mốc 15 điểm Uy tín.',
    rulesSummary: [
      'Ngân hàng đá quý chuẩn theo sĩ số (4/5/7 viên mỗi màu cho 2/3/4 người + 5 Vàng). Giới hạn cầm tối đa 10 chip.',
      'Mỗi lượt chọn 1 trong 4 hành động: Lấy 3 chip khác màu, Lấy 2 chip cùng màu (khi kho còn >= 4), Giữ chỗ 1 thẻ (+1 Vàng, tối đa 3 thẻ) hoặc Mua thẻ.',
      'Đủ bonus thẻ tự động đón 1 Quý tộc (+3 điểm). Ai đạt >= 15 điểm kích hoạt vòng cuối công bằng lượt; hòa điểm xét ít thẻ hơn.',
    ],
    accentColor: '#9333EA',
  },
  catan: {
    id: 'catan',
    category: 'euro',
    roomPrefix: 'CT',
    name: 'Đảo Định Cư 3D (Catan)',
    englishName: 'Catan 3D',
    dimension: '3D',
    supportsAI: true,
    supportsFriends: true,
    minPlayers: 2,
    maxPlayers: 4,
    supportsChat: true,
    supportsVoice: true,
    tagline: 'Đảo 19 ô lục giác 3D chuẩn Catan: Thu hoạch tài nguyên, Đường dài nhất, Đội quân mạnh nhất & Đổi chác.',
    rulesSummary: [
      'Đảo 19 lục giác + 9 Cảng biển (3:1 & 2:1). Dựng 2 Làng + 2 Đường khởi đầu theo vòng rắn tuân thủ Quy tắc Khoảng cách.',
      'Tung 2 xúc xắc thu Gỗ, Gạch, Cừu, Lúa, Quặng; tung ra 7 phải bỏ nửa bài nếu > 7 lá và di chuyển Tướng cướp.',
      'Xây Đường/Làng/Thành phố, mua thẻ Phát triển, giao dịch Cảng/Người chơi; ai đạt 10 Điểm Chiến Thắng (VP) trước sẽ thắng.',
    ],
    accentColor: '#D97706',
  },
  werewolf: {
    id: 'werewolf',
    category: 'party',
    roomPrefix: 'WW',
    name: 'Ma Sói 3D (Werewolf)',
    englishName: 'Werewolf 3D',
    dimension: '3D',
    supportsAI: false,
    supportsFriends: true,
    minPlayers: 4,
    maxPlayers: 12,
    supportsChat: true,
    supportsVoice: true,
    tagline: 'Làng Ma Sói 3D bên lửa trại: Quản trò tự động, Đêm/Ngày, Chat riêng phe Sói & Đàm thoại.',
    rulesSummary: [
      'Chuẩn Ultimate Werewolf: Chỉ chơi cùng bạn bè (4–12 người). Chia vai theo sĩ số: 4–5 (1 Sói), 6–9 (2 Sói + Phù Thủy), 10–12 (3 Sói + Phù Thủy + Thợ Săn).',
      'Thứ tự Đêm: Bảo Vệ (không trùng 2 đêm) → Ma Sói (chat riêng Kênh Sói) → Tiên Tri → Phù Thủy (1 Bình Cứu + 1 Bình Độc).',
      'Ban Ngày: Tranh luận & bỏ phiếu (hòa phiếu hoặc phiếu trắng ≥ cao nhất sẽ không treo cổ). Thợ Săn bắn trước khi xét áp đảo Sói; Dân thắng khi diệt hết Sói, Sói thắng khi số Sói ≥ số Dân.',
    ],
    accentColor: '#4F46E5',
  },
  codenames: {
    id: 'codenames',
    category: 'party',
    roomPrefix: 'CD',
    name: 'Mật Danh Tiếng Việt 3D (Codenames)',
    englishName: 'Codenames 3D',
    dimension: '3D',
    supportsAI: false,
    supportsFriends: true,
    minPlayers: 4,
    maxPlayers: 10,
    supportsChat: true,
    supportsVoice: true,
    tagline: 'Chuẩn CGE 25 thẻ tiếng Việt: Đội trưởng gợi ý 1 từ + 1 số, điệp viên đoán mật danh né Sát thủ.',
    rulesSummary: [
      '4–10 người chia 2 đội Đỏ & Xanh (mỗi đội gồm 1 Đội trưởng thấy bản đồ mật mã và các Điệp viên đoán từ).',
      'Bàn 5×5 gồm 9 thẻ đội đi trước, 8 thẻ đội đi sau, 7 Dân thường và 1 Sát thủ Đen.',
      'Đội trưởng gửi gợi ý (1 từ + số lượng N); Điệp viên đoán tối đa N+1 thẻ. Mở trúng Sát thủ thua ngay lập tức!',
    ],
    accentColor: '#DC2626',
  },
  spyfall: {
    id: 'spyfall',
    category: 'party',
    roomPrefix: 'SF',
    name: 'Ai Là Gián Điệp 3D (Spyfall)',
    englishName: 'Spyfall 3D',
    dimension: '3D',
    supportsAI: false,
    supportsFriends: true,
    minPlayers: 4,
    maxPlayers: 10,
    supportsChat: true,
    supportsVoice: true,
    tagline: 'Chuẩn 24 địa điểm tiếng Việt: Hỏi đáp truy tìm Gián điệp trong 8 phút qua Voice Chat & Bỏ phiếu.',
    rulesSummary: [
      '4–10 người: Tất cả nhận chung 1 Địa điểm mật & vai trò cụ thể, trừ 1 Gián điệp không biết địa điểm.',
      'Luân phiên đặt câu hỏi kín kẽ qua Voice/Chat trong đồng hồ 8 phút để lật mặt Gián điệp mà không để lộ địa điểm.',
      'Có thể tố cáo giữa ván (cần đồng thuận 100% người còn lại) hoặc Gián điệp tự lộ diện đoán đúng Địa điểm để thắng ngay!',
    ],
    accentColor: '#0EA5E9',
  },
  avalon: {
    id: 'avalon',
    category: 'party',
    roomPrefix: 'AV',
    name: 'Kháng Chiến: Bàn Tròn 3D (Avalon)',
    englishName: 'Avalon 3D',
    dimension: '3D',
    supportsAI: false,
    supportsFriends: true,
    minPlayers: 5,
    maxPlayers: 10,
    supportsChat: true,
    supportsVoice: true,
    tagline: 'Chuẩn The Resistance: Avalon — Merlin, Percival, Sát thủ, Morgana, 5 Nhiệm vụ & Không ai bị loại sớm.',
    rulesSummary: [
      '5–10 người chia Phe Thiện (Merlin, Percival, Hiệp sĩ) và Phe Ác (Sát thủ, Morgana, Mordred, Oberon).',
      'Mỗi vòng Thủ lĩnh lập đội đi làm Nhiệm vụ; cả bàn bỏ phiếu duyệt (bác bỏ 5 lần liên tiếp Phe Ác thắng ngay).',
      'Phe Thiện cần 3/5 Nhiệm vụ thành công (Nhiệm vụ 4 từ 7 người cần 2 phiếu Phá mới thất bại), sau đó Sát thủ có 1 cơ hội ám sát Merlin!',
    ],
    accentColor: '#6366F1',
  },
};

export interface PlayerSeat {
  seatIndex: number;
  playerId: string;
  name: string;
  isBot: boolean;
  isHost: boolean;
  connected: boolean;
  ready: boolean;
  color: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  channel: ChatChannel;
  text: string;
  timestamp: number;
  isSystem?: boolean;
}

export interface VoiceParticipant {
  playerId: string;
  name: string;
  muted: boolean;
  deafened: boolean;
}

export interface RoomSettings {
  aiDifficulty: AIDifficulty;
  botCount: number;
  discussionSeconds: number;
  caroBoardSize?: TicTacToeBoardSize;
  goBoardSize?: GoBoardSize;
}

export interface PublicRoomState {
  roomId: string;
  gameType: GameType;
  mode: PlayMode;
  phase: RoomPhase;
  hostId: string;
  seats: PlayerSeat[];
  minPlayers: number;
  maxPlayers: number;
  supportsChat: boolean;
  supportsVoice: boolean;
  settings: RoomSettings;
  gameState: unknown;
  chat: ChatMessage[];
  voiceParticipants: VoiceParticipant[];
  createdAt: number;
}

export interface RoomSummary {
  roomId: string;
  gameType: GameType;
  mode: PlayMode;
  phase: RoomPhase;
  playerCount: number;
  maxPlayers: number;
  minPlayers: number;
}

export interface StandardGameViewProps {
  room: PublicRoomState;
  myPlayerId: string;
  mySeatIndex: number;
  speakingIds?: Record<string, boolean>;
  onAction: (action: Record<string, unknown>) => Promise<string | null>;
  onRematch: () => Promise<string | null>;
}
