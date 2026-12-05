import type { GameType } from './types';

export interface GameRuleQuickFact {
  label: string;
  value: string;
}

export interface GameRuleItem {
  title: string;
  detail: string;
}

export interface GameRuleTable {
  caption: string;
  headers: string[];
  rows: string[][];
}

export interface GameRuleTab {
  id: 'core' | 'special' | 'endgame';
  label: string;
  items: GameRuleItem[];
  table?: GameRuleTable;
}

export interface GameOfficialRulebook {
  gameType: GameType;
  authorityBadge: string;
  quickFacts: GameRuleQuickFact[];
  keyDistinction: string;
  tabs: [GameRuleTab, GameRuleTab, GameRuleTab];
}

export const GAME_OFFICIAL_RULES: Record<GameType, GameOfficialRulebook> = {
  tictactoe: {
    gameType: 'tictactoe',
    authorityBadge: 'Chuẩn M,n,k: 3×3 (3 nước) & Ca-rô 25×25 (5 nước)',
    quickFacts: [
      { label: 'Sĩ số', value: 'Đúng 2 người' },
      { label: 'Chế độ bàn', value: '3×3 hoặc 25×25' },
      { label: 'Đi trước', value: 'X (đổi lượt ván sau)' },
      { label: 'Mục tiêu', value: '3 nước (3×3) · 5 nước (25×25)' },
    ],
    keyDistinction:
      'Hỗ trợ 2 chế độ tiêu chuẩn: Bàn 3×3 cổ điển (3 ký hiệu thẳng hàng thắng, AI Khó dùng Minimax bất bại) và Bàn Cờ Ca-rô 25×25 (625 ô giấy kẻ ô ly, 5 ký hiệu liên tiếp ngang/dọc/chéo thắng ngay, AI Gomoku phân tích thế tứ mở & nước đôi).',
    tabs: [
      {
        id: 'core',
        label: 'Chế độ 3×3 & 25×25',
        items: [
          {
            title: '2 chế độ bàn cờ linh hoạt',
            detail:
              'Người chơi có thể chọn chế độ 3×3 cổ điển hoặc 25×25 Cờ Ca-rô ngay khi tạo phòng, trong phòng chờ, hoặc chủ phòng chuyển nhanh trực tiếp ngay trong ván đấu.',
          },
          {
            title: 'Quân hiệu, lượt đi & tính cố định',
            detail:
              'Ghế 1 (chủ phòng) cầm quân X (Đỏ), ghế 2 cầm quân O (Xanh). Ván đầu X luôn đi trước; mỗi lượt đánh dấu cố định vào đúng 1 ô trống (không di chuyển, không xóa, không đè lên ô đã đánh).',
          },
        ],
        table: {
          caption: 'So sánh chuẩn 2 chế độ bàn Cờ Ca-rô',
          headers: ['Tiêu chí', 'Chế độ 3×3 (Cổ điển)', 'Chế độ 25×25 (Cờ Ca-rô 5 nước)'],
          rows: [
            ['Kích thước lưới', '3 × 3 (9 ô)', '25 × 25 (625 ô, hỗ trợ thu phóng & cuộn mượt)'],
            ['Điều kiện thắng', '3 ký hiệu liên tiếp thẳng hàng', '5 ký hiệu liên tiếp (ngang, dọc, chéo)'],
            ['Thuật toán AI', 'Minimax vét cạn toàn cây', 'Gomoku chiến thuật (cửa sổ 5 ô + thế tứ/tam mở)'],
            ['Kết quả Hòa', 'Kín cả 9 ô chưa có bên thắng', 'Kín cả 625 ô chưa có bên đạt 5 liên tiếp'],
          ],
        },
      },
      {
        id: 'special',
        label: 'Quy tắc & Điều khiển 25×25',
        items: [
          {
            title: 'Luân phiên quyền đi trước khi chơi chuỗi ván',
            detail:
              'Khi kết thúc ván và nhấn Chơi ván mới trong cùng phòng, tỷ số X – O – Hòa được cộng dồn và bên cầm quyền đi trước tự động đảo chiều (X → O → X) để đảm bảo công bằng tuyệt đối.',
          },
          {
            title: 'Tối ưu thao tác bàn 25×25 trên điện thoại & máy tính',
            detail:
              'Bàn 25×25 tự động căn vào tâm bàn (hàng 13, cột 13) khi bắt đầu ván, kèm thanh Thu nhỏ / Chuẩn / Phóng to và nút Về giữa / Nước cuối giúp quan sát toàn cục hoặc chạm chính xác từng ô bằng một tay.',
          },
          {
            title: '3 cấp độ AI (Dễ / Trung bình / Khó)',
            detail:
              'Ở bàn 3×3, AI Khó bất bại tuyệt đối. Ở bàn 25×25, AI Khó tự động ưu tiên chốt 5 nước thắng ngay, chặn các thế 4 nước (kể cả đứt đoạn XX_XX), tạo thế tứ mở hai đầu và thế đôi tam mở.',
          },
        ],
      },
      {
        id: 'endgame',
        label: 'Thắng · Thua · Hòa',
        items: [
          {
            title: 'Điều kiện chiến thắng ngay lập tức',
            detail:
              'Ở chế độ 3×3: xếp đủ 3 ký hiệu liên tiếp theo ngang, dọc hoặc chéo. Ở chế độ 25×25: xếp đủ 5 ký hiệu liên tiếp trở lên theo bất kỳ 1 trong 4 hướng (ngang, dọc, chéo chính, chéo phụ) theo chuẩn Free-style Gomoku — ván đấu dừng ngay ở nước thắng.',
          },
          {
            title: 'Điều kiện Hòa cờ',
            detail:
              'Khi toàn bộ bàn cờ (9 ô với 3×3 hoặc 625 ô với 25×25) đều đã được đánh kín mà không bên nào đạt chuỗi thắng, ván đấu kết thúc Hòa.',
          },
        ],
      },
    ],
  },

  chess: {
    gameType: 'chess',
    authorityBadge: 'Chuẩn Luật Cờ Vua Quốc Tế FIDE',
    quickFacts: [
      { label: 'Sĩ số', value: 'Đúng 2 người' },
      { label: 'Đi trước', value: 'Quân Trắng (Điều 1.1)' },
      { label: 'Bàn cờ', value: '8×8 · 16 quân/bên' },
      { label: 'Mục tiêu', value: 'Chiếu bí Vua đối thủ' },
    ],
    keyDistinction:
      'Phân biệt quan trọng với Cờ Tướng: Trong Cờ Vua chuẩn FIDE, khi đến lượt một bên nhưng bên đó không còn nước đi hợp lệ nào và Vua KHÔNG bị chiếu (Thế pat / Stalemate — Điều 5.2.1) thì ván cờ xử HÒA ngay lập tức, không phải thua.',
    tabs: [
      {
        id: 'core',
        label: 'Quân cờ & Cách đi',
        items: [
          {
            title: 'Thiết lập bàn cờ chuẩn FIDE',
            detail:
              'Bàn 8×8 gồm 64 ô sáng/tối xen kẽ (cột a–h, hàng 1–8), ô góc dưới bên phải mỗi bên luôn là ô sáng (h1 với Trắng, a8 với Đen). Hậu đặt đúng ô cùng màu (Hậu Trắng d1, Hậu Đen d8). Quân Trắng đi trước.',
          },
          {
            title: 'Nguyên tắc ăn quân & bảo vệ Vua',
            detail:
              'Ngoại trừ Tốt ăn chéo và Mã nhảy qua đầu quân khác, các quân đi thẳng tới ô đích có quân địch để ăn và không thể nhảy xuyên quân chắn. Mọi nước đi khiến Vua mình bị chiếu (hoặc không hóa giải chiếu) đều bất hợp lệ.',
          },
        ],
        table: {
          caption: 'Bảng quy tắc di chuyển 6 loại quân (Điều 3 FIDE)',
          headers: ['Quân cờ', 'Số lượng', 'Cách đi & Ăn quân'],
          rows: [
            ['Vua (K)', '1', 'Đi 1 ô theo mọi hướng (ngang, dọc, chéo) vào ô không bị đối phương kiểm soát.'],
            ['Hậu (Q)', '1', 'Đi ngang, dọc hoặc chéo bất kỳ số ô trống nào.'],
            ['Xe (R)', '2', 'Đi ngang hoặc dọc bất kỳ số ô trống nào; tham gia nước Nhập thành.'],
            ['Tượng (B)', '2', 'Đi chéo bất kỳ số ô trống nào trên các ô cùng màu với ô xuất phát.'],
            ['Mã (N)', '2', 'Đi hình chữ L (2×1 ô); là quân duy nhất được nhảy qua đầu quân khác.'],
            ['Tốt (P)', '8', 'Tiến thẳng 1 ô (được tiến 2 ô ở lượt đầu nếu cả 2 ô trống); ăn chéo về phía trước 1 ô.'],
          ],
        },
      },
      {
        id: 'special',
        label: 'Luật đặc biệt FIDE',
        items: [
          {
            title: 'Nhập thành — Castling (Điều 3.8.2)',
            detail:
              'Nước đi kết hợp Vua di chuyển 2 ô về phía Xe và Xe nhảy qua đứng sát bên kia Vua: Nhập thành ngắn cánh Vua (O-O: e1→g1, h1→f1) và Nhập thành dài cánh Hậu (O-O-O: e1→c1, a1→d1). Chỉ hợp lệ khi thỏa cả 6 điều kiện: (1) Vua chưa từng đi; (2) Xe tham gia chưa từng đi; (3) Các ô giữa Vua và Xe đều trống; (4) Vua hiện không bị chiếu; (5) Ô Vua đi qua không bị chiếu; (6) Ô Vua dừng lại không bị chiếu. Lưu ý: Xe bị tấn công hoặc ô b1/b8 bị tấn công ở O-O-O vẫn được nhập thành.',
          },
          {
            title: 'Bắt Tốt qua đường — En Passant (Điều 3.7.3)',
            detail:
              'Khi Tốt đối phương từ hàng xuất phát tiến một mạch 2 ô và dừng ngay sát cạnh Tốt của bạn trên cùng hàng ngang, bạn có quyền dùng Tốt ăn chéo vào ô trống mà Tốt địch vừa lướt qua. Quyền này chỉ có hiệu lực duy nhất ở nước kế tiếp ngay lập tức; bỏ lỡ sẽ mất quyền.',
          },
          {
            title: 'Phong cấp Tốt — Promotion (Điều 3.7.5)',
            detail:
              'Khi Tốt đặt chân tới hàng cuối bên sân đối phương (hàng 8 với Trắng, hàng 1 với Đen), bắt buộc chọn phong cấp ngay trong nước đi đó thành Hậu, Xe, Tượng hoặc Mã cùng màu (không giới hạn số quân Hậu trên bàn).',
          },
        ],
      },
      {
        id: 'endgame',
        label: 'Thắng · Thua · Hòa',
        items: [
          {
            title: 'Chiếu bí (Checkmate — Điều 5.1.1) & Xin thua',
            detail:
              'Vua đang bị chiếu và không có bất kỳ nước hợp lệ nào để chạy Vua, che chắn đường chiếu hoặc ăn quân đang chiếu → bên chiếu bí thắng ngay lập tức. Một bên cũng có thể nhấn Xin thua bất kỳ lúc nào.',
          },
          {
            title: '5 trường hợp Hòa cờ chuẩn FIDE (Điều 5.2 & Điều 9)',
            detail:
              'Hệ thống tự động kiểm tra đầy đủ toàn bộ lịch sử ván cờ để xử Hòa chính xác theo luật quốc tế FIDE và hỗ trợ nút Cầu hòa khi chơi với bạn bè.',
          },
        ],
        table: {
          caption: 'Các điều kiện Hòa cờ chính thức theo FIDE',
          headers: ['Trường hợp Hòa', 'Điều khoản & Điều kiện chính xác'],
          rows: [
            ['Thế pat (Stalemate)', 'Điều 5.2.1: Bên đến lượt không còn nước đi hợp lệ nhưng Vua không bị chiếu.'],
            ['Không đủ lực lượng', 'Điều 5.2.2: K vs K; K+B vs K; K+N vs K; hoặc K+B vs K+B có 2 Tượng cùng màu ô.'],
            ['Lặp thế cờ 3 lần', 'Điều 9.2: Cùng thế cờ lặp lại 3 lần (cùng bên đi, cùng quyền nhập thành & en passant).'],
            ['Luật 50 nước', 'Điều 9.3: 50 hiệp liên tiếp của cả hai bên (100 nước đơn) không đi Tốt và không ăn quân.'],
            ['Thỏa thuận hòa', 'Điều 9.1.2: Một bên gửi đề nghị Cầu hòa và đối thủ chấp nhận.'],
          ],
        },
      },
    ],
  },

  xiangqi: {
    gameType: 'xiangqi',
    authorityBadge: 'Chuẩn WXF & Liên đoàn Cờ Tướng VN',
    quickFacts: [
      { label: 'Sĩ số', value: 'Đúng 2 người' },
      { label: 'Đi trước', value: 'Quân Đỏ (Tiên)' },
      { label: 'Bàn cờ', value: '9×10 giao điểm' },
      { label: 'Hết nước đi', value: 'Khốn Tướng = Thua' },
    ],
    keyDistinction:
      'Khác biệt cốt lõi với Cờ Vua: (1) Hai Tướng tuyệt đối không được Lộ Mặt trên cùng cột dọc không quân chắn; (2) Hết nước đi hợp lệ (Khốn Tướng / Chết ngộp) là THUA CUỘC chứ không phải Hòa; (3) Nghiêm cấm Trường chiếu (chiếu lặp thế cờ 3 lần) theo chuẩn WXF.',
    tabs: [
      {
        id: 'core',
        label: '7 Binh chủng & Cách đi',
        items: [
          {
            title: 'Cấu trúc bàn cờ 9×10, Sông & Cung Tướng',
            detail:
              'Quân cờ đặt tại 90 giao điểm (9 lộ dọc × 10 đường ngang). Giữa hàng 5 và 6 là Sông (Sở Hà – Hán Giới). Mỗi bên có Cung Tướng 3×3 (từ lộ 4 đến lộ 6, 3 hàng cuối mỗi sân). Quân Đỏ (Tiên) luôn đi trước.',
          },
        ],
        table: {
          caption: 'Quy tắc di chuyển & cản quân của 7 binh chủng',
          headers: ['Quân (Đỏ / Đen)', 'SL', 'Cách đi & Quy tắc cản chuẩn WXF'],
          rows: [
            ['Tướng (帥 / 將)', '1', 'Đi ngang/dọc 1 giao điểm, chỉ ở trong Cung 3×3. Cấm Lộ Mặt Tướng.'],
            ['Sĩ (仕 / 士)', '2', 'Đi chéo 1 giao điểm theo đường chéo, chỉ ở trong Cung 3×3 (5 điểm).'],
            ['Tượng (相 / 象)', '2', 'Đi chéo 2 ô (hình chữ điền 2×2), không qua Sông; bị cản nếu có quân ở Mắt Tượng (điểm giữa).'],
            ['Mã (傌 / 馬)', '2', 'Đi chữ nhật 1×2 (thẳng 1 + chéo 1); bị cản chân nếu điểm kề sát theo hướng thẳng có quân đứng.'],
            ['Xe (俥 / 車)', '2', 'Đi và ăn quân ngang/dọc bất kỳ số giao điểm trống nào (không nhảy quân).'],
            ['Pháo (炮 / 砲)', '2', 'Đi không ăn giống Xe; khi ăn quân bắt buộc nhảy qua đúng 1 quân làm Ngòi Pháo.'],
            ['Tốt (兵 / 卒)', '5', 'Chưa qua Sông chỉ tiến thẳng 1 ô; qua Sông được tiến thẳng hoặc đi ngang 1 ô. Cấm đi lùi.'],
          ],
        },
      },
      {
        id: 'special',
        label: 'Điều cấm & Luật WXF',
        items: [
          {
            title: 'Cấm Lộ Mặt Tướng (Đối mặt Tướng)',
            detail:
              'Hai quân Tướng Đỏ và Đen không bao giờ được đứng trên cùng một cột dọc mà không có bất kỳ quân nào chắn ở giữa. Mọi nước di chuyển trực tiếp hoặc gián tiếp làm mở trục lộ giữa hai Tướng đều phạm luật và bị chặn.',
          },
          {
            title: 'Cản chân Mã & Chặn mắt Tượng',
            detail:
              'Khác quân Mã trong Cờ Vua, Mã Cờ Tướng bị cản chân nếu có quân (ta hoặc địch) đứng ngay giao điểm sát cạnh theo hướng bước thẳng đầu tiên. Tượng cũng bị kẹt mắt nếu giao điểm chính giữa đường chéo 2×2 có bất kỳ quân nào.',
          },
          {
            title: 'Ngòi Pháo (Đúng 1 quân đệm)',
            detail:
              'Pháo chỉ được ăn quân địch khi nằm cùng hàng ngang hoặc cột dọc và ở giữa có chính xác 1 quân (bất kể màu nào) làm ngòi. Nếu có 0 quân hoặc từ 2 quân trở lên ở giữa thì không thể ăn.',
          },
          {
            title: 'Cấm Trường Chiếu (Luật chống chiếu lặp WXF)',
            detail:
              'Nghiêm cấm một bên liên tục chiếu Tướng đối phương làm lặp lại đúng cùng một thế cờ tới lần thứ 3. Bên đơn phương Trường chiếu buộc phải đổi nước đi khác (hệ thống sẽ chặn nước chiếu lặp lần 3 nếu còn nước khác; nếu không còn nước nào ngoài chiếu lặp thì bị xử thua).',
          },
        ],
      },
      {
        id: 'endgame',
        label: 'Thắng · Thua · Hòa',
        items: [
          {
            title: 'Chiếu bí (Tuyệt sát) & Khốn Tướng (Hết nước đi = Thua)',
            detail:
              'Bên nào bị chiếu bí không thể hóa giải, HOẶC đến lượt nhưng không còn bất kỳ nước đi hợp lệ nào trên bàn (Khốn Tướng / Chết ngộp — kể cả khi không bị chiếu) đều bị xử THUA ngay lập tức theo luật WXF và Việt Nam.',
          },
          {
            title: '4 trường hợp Hòa cờ chuẩn WXF',
            detail:
              '(1) Cả hai bên không còn bất kỳ quân tấn công nào (hết sạch Xe, Pháo, Mã, Tốt — chỉ còn Tướng, Sĩ, Tượng); (2) Luật 60 hiệp tự nhiên: đủ 60 hiệp liên tiếp (120 nước đi đơn) không có quân nào bị ăn; (3) Lặp lại thế cờ 3 lần hợp lệ (không bên nào đơn phương Trường chiếu); (4) Hai bên thống nhất Cầu hòa / Đồng ý hòa.',
          },
        ],
      },
    ],
  },

  monopoly: {
    gameType: 'monopoly',
    authorityBadge: 'Chuẩn Luật Cờ Tỷ Phú Quốc Tế Hasbro',
    quickFacts: [
      { label: 'Sĩ số', value: '2–4 người (có AI)' },
      { label: 'Vốn ban đầu', value: '$1,500 · GO +$200' },
      { label: 'Bàn cờ', value: '40 ô · 8 bộ màu' },
      { label: 'Mục tiêu', value: 'Tỷ phú cuối cùng' },
    ],
    keyDistinction:
      'Hai luật chuẩn Hasbro dễ nhầm nhất: (1) Ô Bãi Đỗ Xe Miễn Phí (Free Parking) chỉ là ô nghỉ an toàn $0 — KHÔNG gom quỹ thưởng tiền thuế; (2) Khi đang ngồi trong Tù, bạn VẪN ĐƯỢC thu tiền thuê đất, xây/bán nhà và thế chấp bình thường.',
    tabs: [
      {
        id: 'core',
        label: 'Lượt chơi & Tiền thuê',
        items: [
          {
            title: 'Khởi đầu, Qua GO & Tung đôi',
            detail:
              'Mỗi người chơi bắt đầu tại ô Bắt Đầu (GO) với $1,500. Mỗi lần đi qua hoặc dừng tại GO theo chiều tiến nhận +$200. Tung được cặp Đôi (1-1..6-6) được đi thêm 1 lượt; nhưng tung Đôi 3 lần liên tiếp trong cùng lượt sẽ bị đưa thẳng vào Tù (không đi nước thứ 3 và không nhận $200).',
          },
          {
            title: 'Mua tài sản & Độc quyền bộ màu (Monopoly)',
            detail:
              'Khi dừng tại ô Đất, Bến Ga hoặc Công ty vô chủ, có quyền Mua đúng giá niêm yết hoặc Bỏ qua. Nếu sở hữu trọn bộ tất cả ô trong cùng 1 màu (không có ô nào thế chấp), tiền thuê đất trống (0 nhà) được nhân đôi (×2).',
          },
        ],
        table: {
          caption: 'Bảng tính tiền thuê & phí chuẩn Hasbro',
          headers: ['Loại ô', 'Quy tắc thu phí / tiền thuê'],
          rows: [
            ['Đất thường (Property)', 'Thu theo bảng giá (0 nhà → 4 nhà → Khách sạn). Đủ bộ màu không thế chấp: ×2 tiền thuê đất trống.'],
            ['4 Bến Ga ($200/ga)', 'Thu theo số Ga không thế chấp cùng chủ: 1 Ga = $25 · 2 Ga = $50 · 3 Ga = $100 · 4 Ga = $200.'],
            ['2 Công ty ($150/ô)', 'Sở hữu 1 công ty = 4 × tổng 2 xúc xắc; sở hữu cả 2 công ty = 10 × tổng 2 xúc xắc.'],
            ['Ô Thuế & Bãi Đỗ Xe', 'Thuế Thu Nhập nộp $200; Thuế Xa Xỉ nộp $100 cho Ngân hàng. Bãi Đỗ Xe Miễn Phí = $0.'],
            ['Tài sản đang Thế chấp', 'Miễn toàn bộ tiền thuê ($0) cho người dừng vào.'],
          ],
        },
      },
      {
        id: 'special',
        label: 'Xây nhà, Thế chấp & Tù',
        items: [
          {
            title: 'Luật Xây & Bán công trình đều (Even Building Rule)',
            detail:
              'Chỉ được xây Nhà khi nắm trọn bộ màu và không có ô nào đang thế chấp. Phải xây đều giữa các ô cùng màu (chênh tối đa 1 nhà: mọi ô có 1 nhà mới được xây nhà thứ 2...). Đủ 4 nhà trên mọi ô trong nhóm mới được nâng cấp lên Khách sạn. Khi bán lại công trình cho Ngân hàng thu hồi 50% chi phí xây dựng, và cũng phải bán đều từ ô nhiều công trình nhất xuống.',
          },
          {
            title: 'Thế chấp (50%) & Giải chấp (+10% lãi)',
            detail:
              'Trước khi thế chấp một ô đất, bắt buộc phải bán hết toàn bộ Nhà/Khách sạn trong cả bộ màu đó. Thế chấp thu về 50% giá mua gốc. Để chuộc lại (giải chấp), trả cho Ngân hàng giá trị thế chấp cộng 10% lãi suất (làm tròn lên).',
          },
          {
            title: 'Luật Nhà Tù (3 cách ra Tù & quy tắc lượt thứ 3)',
            detail:
              'Vào Tù khi đáp ô Vào Tù, rút thẻ Vào Tù hoặc tung đôi 3 lần liên tiếp (không nhận $200). Có 3 cách ra Tù: (1) Nộp phạt $50 trước khi tung; (2) Dùng Thẻ Ra Tù Miễn Phí trước khi tung; (3) Cố tung cặp Đôi trong tối đa 3 lượt — tung được Đôi thoát Tù miễn phí và đi đúng số bước đó (không thưởng thêm lượt). Nếu hết lượt thứ 3 vẫn không ra Đôi, BẮT BUỘC nộp phạt $50 (thiếu tiền phải bán nhà/thế chấp xoay vốn) và đi theo tổng xúc xắc vừa tung.',
          },
        ],
      },
      {
        id: 'endgame',
        label: 'Nợ, Phá sản & Chiến thắng',
        items: [
          {
            title: 'Pha Xoay vốn trả nợ (Debt Resolution)',
            detail:
              'Khi tiền mặt không đủ trả tiền thuê, thuế hoặc tiền phạt, người chơi phải bán bớt Nhà/Khách sạn (thu 50%) hoặc Thế chấp đất đai để gom đủ tiền trước khi kết thúc lượt.',
          },
          {
            title: 'Thanh lý tài sản & Phá sản chuẩn Hasbro',
            detail:
              'Nếu không thể trả nổi khoản nợ và Tuyên bố Phá sản: toàn bộ Nhà/Khách sạn còn lại được thanh lý 50% thành tiền mặt. Nếu nợ một người chơi khác, toàn bộ tiền mặt còn lại, sổ đỏ đất đai (giữ trạng thái thế chấp nếu có) và Thẻ Ra Tù Miễn Phí được chuyển giao cho chủ nợ đó. Nếu nợ Ngân hàng, đất đai trả về vô chủ (xóa thế chấp) và thẻ ra Tù thu hồi.',
          },
          {
            title: 'Điều kiện chiến thắng',
            detail:
              'Người chơi cuối cùng còn trụ lại không bị phá sản trở thành Tỷ phú chiến thắng chung cuộc.',
          },
        ],
      },
    ],
  },

  cangua: {
    gameType: 'cangua',
    authorityBadge: 'Chuẩn Truyền Thống Việt Nam (2 Xúc Xắc)',
    quickFacts: [
      { label: 'Sĩ số', value: '2–4 người (4 ngựa/người)' },
      { label: 'Hướng đi', value: 'Ngược kim đồng hồ' },
      { label: 'Xuất quân', value: 'Tung Đôi hoặc 1–6' },
      { label: 'Đích thắng', value: '4 ngựa kín bậc 3–4–5–6' },
    ],
    keyDistinction:
      'Đặc trưng Cờ Cá Ngựa Việt Nam khác Ludo phương Tây: Tuyệt đối KHÔNG ĐƯỢC NHẢY VƯỢT QUA ĐẦU bất kỳ quân ngựa nào (kể cả quân mình hay quân địch) đang đứng chắn đường trên 56 ô biên hoặc trong 6 bậc chuồng đích!',
    tabs: [
      {
        id: 'core',
        label: 'Xuất quân & Di chuyển',
        items: [
          {
            title: 'Bố trí bàn cờ & 4 quân ngựa',
            detail:
              '4 màu Đỏ, Xanh dương, Xanh lá, Vàng (khi chơi 2 người tự động xếp ngồi chéo góc Đỏ – Xanh lá cho cân bằng). Mỗi người có 4 quân ngựa trong Chuồng xuất phát; đường đua ngoài gồm 56 ô chạy ngược chiều kim đồng hồ và 6 bậc Chuồng đích (Bậc 1 → Bậc 6).',
          },
          {
            title: 'Luật Xuất quân (Đôi hoặc Nhất – Lục)',
            detail:
              'Tung 2 xúc xắc ra cặp Đôi (1-1, 2-2, 3-3, 4-4, 5-5, 6-6) hoặc Nhất – Lục (1-6 / 6-1) được quyền xuất 1 ngựa từ Chuồng ra ô Xuất phát (dùng trọn cả 2 viên xúc xắc), miễn ô Xuất phát không có ngựa cùng màu đang đứng. Nếu ô Xuất phát có ngựa địch sẽ đá bay ngựa địch ngay lập tức.',
          },
          {
            title: 'Thưởng lượt tung & Tách/gộp 2 xúc xắc',
            detail:
              'Tung ra cặp Đôi được thưởng thêm 1 lượt tung (tối đa 2 lần thưởng liên tiếp = 3 lần tung/lượt). Khi di chuyển ngựa trên bàn, có thể gộp tổng 2 viên (D1 + D2) cho 1 ngựa, hoặc tách riêng từng viên để đi 1 hoặc 2 ngựa khác nhau.',
          },
        ],
      },
      {
        id: 'special',
        label: 'Cản ngựa, Đá ngựa & Vào chuồng',
        items: [
          {
            title: 'Luật Cản ngựa (Cấm nhảy cóc)',
            detail:
              'Trên toàn bộ đường đua 56 ô và trong 6 bậc chuồng đích, ngựa không được nhảy vượt qua đầu bất kỳ quân nào đứng ở các ô trung gian. Hai quân ngựa cùng màu cũng không được đứng chồng cùng 1 ô.',
          },
          {
            title: 'Luật Đá ngựa (Về chuồng xuất phát)',
            detail:
              'Khi bước cuối cùng của nước đi dừng chính xác tại ô đang có ngựa đối phương trên 56 ô đường biên (bao gồm cả khi đối phương đang đứng chờ ở Cửa chuồng), ngựa đó bị đá văng về Chuồng xuất phát và phải chờ xuất quân lại. Ngựa đã vào các bậc 1–6 trong Chuồng đích là vùng an toàn tuyệt đối.',
          },
          {
            title: 'Dừng Cửa chuồng & Luật Vào chuồng (Thầu mạ)',
            detail:
              'Ngựa chạy trọn 1 vòng phải dừng đúng tại ô Cửa chuồng (ô số 55) của màu mình — không được đi lố vượt quá cửa chuồng. Từ Cửa chuồng, nếu tung được giá trị k (1 ≤ k ≤ 6, theo 1 viên hoặc tổng 2 viên) và các bậc 1..k đều trống, ngựa được tiến thẳng vào Bậc k (tung 6 vào thẳng đỉnh Bậc 6 gọi là "Thầu mạ").',
          },
          {
            title: 'Luật Thăng bậc trong chuồng (Bậc 1 → Bậc 6)',
            detail:
              'Ngựa đã ở Bậc s (1..5) được leo lên cao hơn khi: (1) tung đúng số của bậc kế tiếp (s + 1) để bước lên Bậc s + 1 nếu trống; hoặc (2) dùng 1 viên xúc xắc có số chấm k sao cho s + k ≤ 6 và không bị ngựa mình chắn trên đường leo.',
          },
        ],
      },
      {
        id: 'endgame',
        label: 'Thắng cuộc & Xếp hạng',
        items: [
          {
            title: 'Điều kiện chiến thắng (Xếp kín 3–4–5–6)',
            detail:
              'Người chơi đầu tiên đưa được cả 4 quân ngựa vào Chuồng đích và xếp chiếm trọn 4 bậc cao nhất là Bậc 6, Bậc 5, Bậc 4 và Bậc 3 sẽ lập tức giành chiến thắng chung cuộc.',
          },
          {
            title: 'Hết nước đi hợp lệ',
            detail:
              'Nếu sau khi tung xúc xắc không có bất kỳ nước đi hợp lệ nào (chưa xuất được quân hoặc bị cản toàn bộ), lượt tự động chuyển cho người kế tiếp — trừ khi vừa tung Đôi còn quyền thưởng lượt thì được tung tiếp.',
          },
        ],
      },
    ],
  },

  werewolf: {
    gameType: 'werewolf',
    authorityBadge: 'Chuẩn Quốc Tế Ultimate Werewolf',
    quickFacts: [
      { label: 'Sĩ số', value: '4–12 người (Chỉ bạn bè)' },
      { label: 'Quản trò', value: 'Tự động theo chu kỳ' },
      { label: 'Giao tiếp', value: 'Chat + Voice theo pha' },
      { label: 'Phe phái', value: 'Phe Dân vs Phe Sói' },
    ],
    keyDistinction:
      'Hai luật chuẩn quan trọng: (1) Ở pha bỏ phiếu ban ngày, nếu Bỏ phiếu trắng có số phiếu ≥ nghi phạm cao nhất hoặc xảy ra Hòa phiếu thì KHÔNG AI bị treo cổ; (2) Khi Thợ Săn bị loại, phát súng cuối cùng của Thợ Săn luôn diễn ra TRƯỚC khi xét điều kiện thắng áp đảo của Phe Sói!',
    tabs: [
      {
        id: 'core',
        label: 'Vai trò & Sĩ số',
        items: [
          {
            title: 'Chỉ chơi cùng người thật & Bảo mật vai trò',
            detail:
              'Ma Sói yêu cầu từ 4 đến 12 người chơi thật (không dùng AI Bot). Đầu ván Quản trò chia bài bí mật: mỗi người chỉ thấy vai của mình; riêng Phe Ma Sói thấy mặt đồng bọn ngay từ đầu.',
          },
        ],
        table: {
          caption: 'Bảng phân bổ vai trò tự động theo sĩ số phòng',
          headers: ['Sĩ số phòng', 'Phe Ma Sói', 'Các vai trò Phe Dân Làng'],
          rows: [
            ['4 – 5 người', '1 Ma Sói', '1 Tiên Tri, 1 Bảo Vệ, và 1–2 Dân Làng.'],
            ['6 – 9 người', '2 Ma Sói', '1 Tiên Tri, 1 Bảo Vệ, 1 Phù Thủy, và 1–4 Dân Làng.'],
            ['10 – 12 người', '3 Ma Sói', '1 Tiên Tri, 1 Bảo Vệ, 1 Phù Thủy, 1 Thợ Săn, và 3–5 Dân Làng.'],
          ],
        },
      },
      {
        id: 'special',
        label: 'Năng lực & Chu kỳ Đêm–Ngày',
        items: [
          {
            title: 'Thứ tự gọi dậy Ban Đêm & Chống lộ thông tin',
            detail:
              'Mỗi đêm diễn ra theo thứ tự chuẩn: Bảo Vệ → Ma Sói → Tiên Tri → Phù Thủy. Ban đêm hệ thống tự động khóa mic và chat chung của Dân Làng; chỉ Phe Sói chat riêng trong Kênh Sói. Nếu 1 vai trò đặc biệt đã chết, Quản trò vẫn giữ nhịp đếm ngắn để không làm lộ việc vai trò đó đã mất.',
          },
          {
            title: 'Bảo Vệ (Bodyguard) & Tiên Tri (Seer)',
            detail:
              'Bảo Vệ chọn 1 người còn sống (được tự bảo vệ mình) để chặn đòn cắn của Sói đêm đó — KHÔNG ĐƯỢC bảo vệ cùng 1 người 2 đêm liên tiếp và không đỡ được Bình Độc của Phù Thủy. Tiên Tri mỗi đêm soi 1 người khác còn sống để biết chính xác họ là Ma Sói hay Không phải Sói.',
          },
          {
            title: 'Phù Thủy (Witch — từ 6 người)',
            detail:
              'Có 2 bình phép, mỗi bình chỉ dùng duy nhất 1 lần cả ván: Bình Cứu (biết ai bị Sói tấn công đêm nay và chọn cứu, kể cả tự cứu; không biết Bảo Vệ có đang đỡ người đó hay không) và Bình Độc (loại bỏ thêm 1 người còn sống, xuyên qua lớp chắn Bảo Vệ). Có thể dùng cả 2 bình trong cùng 1 đêm.',
          },
          {
            title: 'Thợ Săn (Hunter — từ 10 người) & Kênh Linh Hồn',
            detail:
              'Khi Thợ Săn chết (bị loại ban đêm hoặc bị treo cổ ban ngày), Thợ Săn lập tức được bắn kéo theo 1 người chơi còn sống. Người chơi đã bị loại chuyển sang Kênh Linh Hồn (chỉ trò chuyện riêng với người đã chết, không thể lộ thông tin cho người sống).',
          },
        ],
      },
      {
        id: 'endgame',
        label: 'Bỏ phiếu & Điều kiện thắng',
        items: [
          {
            title: 'Luật Bỏ phiếu treo cổ Ban Ngày',
            detail:
              'Sau phần tranh luận qua Chat & Đàm thoại, toàn bộ người còn sống bỏ phiếu chọn 1 nghi phạm hoặc chọn Bỏ phiếu trắng. Một người chỉ bị treo cổ khi có số phiếu cao nhất duy nhất VÀ nhiều hơn số phiếu trắng. Nếu hòa phiếu cao nhất hoặc phiếu trắng ≥ phiếu cao nhất thì hôm đó không ai bị treo cổ.',
          },
          {
            title: 'Phe Dân Làng chiến thắng',
            detail:
              'Ngay khi toàn bộ Ma Sói trong làng bị tiêu diệt hết (số Ma Sói còn sống = 0). Kể cả trường hợp phát súng cuối của Thợ Săn hạ nốt con Sói cuối cùng.',
          },
          {
            title: 'Phe Ma Sói chiến thắng',
            detail:
              'Ngay khi số Ma Sói còn sống lớn hơn hoặc bằng số người thuộc Phe Dân Làng còn sống (Sói đạt thế cân bằng/áp đảo biểu quyết — được xét sau khi hoàn tất phát súng của Thợ Săn nếu có).',
          },
        ],
      },
    ],
  },

  othello: {
    gameType: 'othello',
    authorityBadge: 'Chuẩn Liên đoàn Cờ Lật Thế giới WOF',
    quickFacts: [
      { label: 'Sĩ số', value: 'Đúng 2 người' },
      { label: 'Bàn cờ', value: '8×8 (64 quân 2 mặt)' },
      { label: 'Đi trước', value: 'Quân Đen (Ghế 1)' },
      { label: 'Mục tiêu', value: 'Nhiều quân nhất khi hết bàn' },
    ],
    keyDistinction:
      'Mọi nước đi hợp lệ bắt buộc phải kẹp và lật ít nhất 1 quân đối phương theo 8 hướng; tuyệt đối không được tự ý bỏ lượt khi còn nước đi hợp lệ, và tự động nhường lượt khi bí nước.',
    tabs: [
      {
        id: 'core',
        label: 'Thiết lập & Cách kẹp quân',
        items: [
          {
            title: 'Bố cục khởi đầu 4 quân tâm bàn (WOF)',
            detail:
              'Bắt đầu ván với 4 quân xếp chéo tại 4 ô trung tâm: Trắng ở d4, e5 và Đen ở e4, d5. Quân Đen luôn đi nước đầu tiên.',
          },
          {
            title: 'Quy tắc Kẹp & Lật đồng thời 8 hướng',
            detail:
              'Đặt quân vào ô trống sao cho giữa quân vừa đặt và một quân cùng màu đã có trên bàn tồn tại ít nhất 1 quân địch liền mạch (không có ô trống xen giữa) theo hàng ngang, cột dọc hoặc đường chéo. Toàn bộ các dãy quân bị kẹp trên tất cả 8 hướng sẽ đồng loạt lật sang màu của bạn.',
          },
        ],
      },
      {
        id: 'special',
        label: 'Nhường lượt & Chiến thuật',
        items: [
          {
            title: 'Luật Bắt buộc đi / Tự động Nhường lượt (Forced Pass)',
            detail:
              'Nếu bạn có ít nhất 1 nước đi hợp lệ, bạn bắt buộc phải đi. Nếu bạn không còn bất kỳ nước kẹp nào trong khi đối thủ vẫn còn nước hợp lệ, hệ thống sẽ tự động nhường lượt lại cho đối thủ tiếp tục đi.',
          },
          {
            title: 'Giá trị 4 Góc bàn (Corners)',
            detail:
              'Quân cờ nằm ở 4 ô góc (a1, h1, a8, h8) không bao giờ có thể bị đối thủ kẹp lật lại, đóng vai trò điểm neo vững chắc nhất trên toàn bàn cờ.',
          },
        ],
      },
      {
        id: 'endgame',
        label: 'Kết thúc & Tính điểm',
        items: [
          {
            title: 'Điều kiện kết thúc ván đấu',
            detail:
              'Ván đấu kết thúc ngay khi đủ 64 ô đã kín quân, một bên bị lật sạch về 0 quân, hoặc cả 2 bên đều không còn nước đi hợp lệ nào.',
          },
          {
            title: 'Phân định Thắng · Hòa',
            detail:
              'Đếm tổng số quân Đen và quân Trắng hiện diện trên bàn. Bên sở hữu nhiều quân hơn thắng; nếu bằng nhau (ví dụ 32–32) ván đấu kết thúc Hòa.',
          },
        ],
      },
    ],
  },

  oanquan: {
    gameType: 'oanquan',
    authorityBadge: 'Chuẩn Luật Dân Gian Việt Nam',
    quickFacts: [
      { label: 'Sĩ số', value: 'Đúng 2 người' },
      { label: 'Bàn cờ', value: '10 ô Dân · 2 ô Quan' },
      { label: 'Quy đổi', value: '1 Quan = 10 Dân' },
      { label: 'Tổng điểm', value: '70 điểm toàn bàn' },
    ],
    keyDistinction:
      'Áp dụng trọn vẹn luật dân gian cổ truyền: Rải quân nối tiếp, Ăn liên hoàn cách ô, bắt buộc Rải lại 5 quân / Vay dân khi trống 5 ô dân bên mình, và Hết Quan Tàn Dân.',
    tabs: [
      {
        id: 'core',
        label: 'Bàn cờ & Cách rải quân',
        items: [
          {
            title: 'Bố trí 10 ô Dân & 2 ô Quan',
            detail:
              'Mỗi người sở hữu 5 ô Dân đối diện mình (mỗi ô khởi đầu 5 viên sỏi Dân) và hai đầu bàn là 2 ô Quan bán nguyệt (mỗi ô chứa 1 viên Quan lớn trị giá 10 điểm Dân).',
          },
          {
            title: 'Bốc quân, chọn chiều & Rải nối tiếp',
            detail:
              'Đến lượt, chọn 1 ô Dân có quân thuộc phía mình, chọn rải sang Trái hoặc Phải rồi thả từng viên 1 vào các ô kế tiếp. Nếu sau viên cuối cùng là 1 ô Dân có quân, tiếp tục bốc hết ô đó để rải nối tiếp theo cùng chiều.',
          },
        ],
      },
      {
        id: 'special',
        label: 'Ăn quân, Vay dân & Cấm đi Quan',
        items: [
          {
            title: 'Ăn quân & Ăn liên hoàn (Ăn cách ô)',
            detail:
              'Nếu ngay sau ô cuối cùng bạn rải là 1 ô TRỐNG, và ô kế tiếp nữa có quân (Dân hoặc Quan), bạn được ăn toàn bộ số quân ở ô đó. Nếu sau ô vừa ăn lại tiếp tục là 1 ô trống rồi đến ô có quân, bạn được ăn liên hoàn cho đến khi bị ngắt mạch.',
          },
          {
            title: 'Dừng lượt khi gặp ô Quan hoặc 2 ô trống liền nhau',
            detail:
              'Không được bốc quân từ ô Quan để rải tiếp. Nếu ô kế tiếp sau viên cuối là ô Quan (còn quân) hoặc gặp 2 ô trống liên tiếp, lượt đi của bạn kết thúc.',
          },
          {
            title: 'Luật Rải lại & Vay dân',
            detail:
              'Đầu lượt của bạn mà cả 5 ô Dân phía mình đều trống trơn (trong khi vẫn còn Quan trên bàn), bạn phải lấy 5 Dân đã ăn rải mỗi ô 1 viên để tiếp tục chơi. Nếu không đủ 5 Dân, hệ thống tự động ghi sổ Vay dân từ đối thủ và khấu trừ khi tổng kết điểm.',
          },
        ],
      },
      {
        id: 'endgame',
        label: 'Hết Quan Tàn Dân & Tính điểm',
        items: [
          {
            title: 'Hết Quan, Tàn Dân',
            detail:
              'Ngay khi cả 2 ô Quan ở hai đầu đều đã bị ăn sạch (không còn Quan lẫn Dân trong ô Quan), ván đấu kết thúc. Toàn bộ số quân Dân còn sót lại trên 5 ô phía bên nào sẽ thuộc về người đó ("Kéo dân về nhà").',
          },
          {
            title: 'Tổng kết điểm cuối ván',
            detail:
              'Điểm cuối cùng = (Số Quan ăn × 10) + Số Dân ăn + Dân vay đối thủ nợ − Dân mình đã vay. Bên nhiều điểm hơn giành chiến thắng (bằng 35–35 xử Hòa).',
          },
        ],
      },
    ],
  },

  connectfour: {
    gameType: 'connectfour',
    authorityBadge: 'Chuẩn Luật Quốc Tế Hasbro 7×6',
    quickFacts: [
      { label: 'Sĩ số', value: 'Đúng 2 người' },
      { label: 'Khung đứng', value: '7 cột × 6 hàng (42 ô)' },
      { label: 'Quân cờ', value: 'Đỏ (Đi trước) · Vàng' },
      { label: 'Mục tiêu', value: '4 đĩa liên tiếp thắng' },
    ],
    keyDistinction:
      'Mọi đồng xu đều chịu trọng lực rơi xuống ô trống thấp nhất của cột được chọn; không thể đặt lơ lửng giữa không trung.',
    tabs: [
      {
        id: 'core',
        label: 'Cách thả đĩa',
        items: [
          {
            title: 'Trọng lực theo cột',
            detail:
              'Hai người chơi (Đỏ và Vàng) luân phiên chọn 1 trong 7 cột chưa đầy. Đĩa cờ rơi thẳng xuống đáy cột hoặc chồng lên đĩa cao nhất hiện có trong cột đó.',
          },
          {
            title: 'Luân phiên quyền đi trước giữa các ván',
            detail:
              'Ván đầu tiên quân Đỏ đi trước; khi nhấn Đấu lại trong cùng phòng, tỷ số được cộng dồn và quyền đi trước tự động luân phiên giữa Đỏ và Vàng.',
          },
        ],
      },
      {
        id: 'special',
        label: 'Chiến thuật & AI Alpha-Beta',
        items: [
          {
            title: 'Kiểm soát cột trung tâm',
            detail:
              'Cột giữa (cột 4) tham gia vào nhiều đường chéo và hàng ngang 4 ô nhất; giữ nhịp chẵn/lẻ ở các hàng trên là chìa khóa tạo thế "nước đôi" không thể đỡ.',
          },
          {
            title: 'AI 3 cấp độ',
            detail:
              'Hỗ trợ AI Alpha-Beta Minimax (Dễ / Trung bình / Khó) có khả năng tìm chuỗi thắng trực tiếp, chặn bẫy đôi và tính trước nhiều nước.',
          },
        ],
      },
      {
        id: 'endgame',
        label: 'Thắng · Hòa',
        items: [
          {
            title: 'Nối đủ 4 đĩa liên tiếp',
            detail:
              'Người đầu tiên xếp được từ 4 đĩa cùng màu liên tiếp theo hàng ngang, cột dọc, đường chéo chính hoặc đường chéo phụ thắng ngay lập tức.',
          },
          {
            title: 'Hòa cờ khi kín 42 ô',
            detail:
              'Nếu toàn bộ 42 ô trong khung 7×6 đều đã kín mà chưa bên nào đạt 4 liên tiếp, ván đấu kết thúc Hòa.',
          },
        ],
      },
    ],
  },

  go: {
    gameType: 'go',
    authorityBadge: 'Chuẩn Cờ Vây Tính Điểm Khu Vực (Area / Tromp-Taylor)',
    quickFacts: [
      { label: 'Sĩ số', value: 'Đúng 2 người' },
      { label: 'Kích thước', value: '9×9 · 13×13 · 19×19' },
      { label: 'Đi trước', value: 'Quân Đen · Trắng +6.5 Komi' },
      { label: 'Mục tiêu', value: 'Chiếm tổng lãnh thổ lớn hơn' },
    ],
    keyDistinction:
      'Thực thi đầy đủ Khí (Liberties), ăn cụm quân hết khí, Cấm Tự Sát (No-Suicide), Cấm Cướp Ko lặp hình (Superko) và Komi +6.5 điểm cho quân Trắng.',
    tabs: [
      {
        id: 'core',
        label: 'Khí, Ăn quân & Bàn cờ',
        items: [
          {
            title: 'Đặt quân trên giao điểm & Khí (Liberties)',
            detail:
              'Quân Đen đi trước, quân Trắng đi sau và được bù Komi +6.5 điểm. Quân cờ được đặt cố định vào giao điểm trống. Các giao điểm trống kề ngang/dọc với một quân hoặc cụm quân nối liền cùng màu gọi là Khí.',
          },
          {
            title: 'Ăn quân (Capture)',
            detail:
              'Khi bạn đặt quân làm giảm số Khí của một hoặc nhiều cụm quân đối thủ kề bên xuống 0, toàn bộ cụm quân đối thủ đó lập tức bị nhấc khỏi bàn cờ.',
          },
        ],
      },
      {
        id: 'special',
        label: 'Cấm Tự Sát & Luật Ko',
        items: [
          {
            title: 'Luật Cấm Tự Sát (No-Suicide)',
            detail:
              'Không được đặt quân vào một ô khiến chính cụm quân của mình rơi về 0 Khí, NGOẠI TRỪ trường hợp nước đi đó ăn được ít nhất 1 quân đối thủ trước để tự mở lại Khí.',
          },
          {
            title: 'Luật Cấm Lặp Hình (Ko / Positional Superko)',
            detail:
              'Cấm đánh nước đi làm tái tạo lại chính xác trạng thái bàn cờ đã từng xuất hiện trước đó — buộc người chơi phải đi nước khác (tìm "kiếp tài") trước khi có thể ăn lại ô Ko.',
          },
        ],
      },
      {
        id: 'endgame',
        label: 'Bỏ lượt (Pass) & Tính điểm Khu vực',
        items: [
          {
            title: 'Kết thúc bằng 2 lần Bỏ lượt liên tiếp',
            detail:
              'Khi thấy bàn cờ đã định hình xong lãnh thổ, người chơi nhấn Bỏ lượt (Pass). Khi cả hai bên cùng Bỏ lượt liên tiếp, ván đấu chuyển sang bước tổng kết điểm tự động.',
          },
          {
            title: 'Cách tính điểm Khu vực (Area Scoring)',
            detail:
              'Điểm Đen = Số quân Đen trên bàn + số giao điểm trống chỉ chạm riêng quân Đen. Điểm Trắng = Số quân Trắng trên bàn + số giao điểm trống chỉ chạm riêng quân Trắng + 6.5 Komi. Bên có điểm cao hơn thắng.',
          },
        ],
      },
    ],
  },

  battleship: {
    gameType: 'battleship',
    authorityBadge: 'Chuẩn Hạm Đội 5 Tàu Hasbro 10×10',
    quickFacts: [
      { label: 'Sĩ số', value: 'Đúng 2 người' },
      { label: 'Lưới biển', value: '10×10 (A–J · 1–10)' },
      { label: 'Hạm đội', value: '5 chiến hạm (17 ô)' },
      { label: 'Mục tiêu', value: 'Đánh chìm hết 5 tàu địch' },
    ],
    keyDistinction:
      'Vị trí tàu đối thủ được bảo mật hoàn toàn phía server; chỉ những ô đã bắn (Trúng/Trượt) và thân tàu đã bị đánh chìm hoàn toàn mới lộ diện trên radar 3D.',
    tabs: [
      {
        id: 'core',
        label: 'Dàn trận Hạm đội 5 tàu',
        items: [
          {
            title: 'Giai đoạn Dàn trận Bí mật (Setup)',
            detail:
              'Mỗi bên bố trí đủ 5 chiến hạm trên lưới 10×10 theo chiều ngang hoặc dọc, không chồng lấn và không vượt biên. Bạn có thể bấm Xếp ngẫu nhiên hoặc tự chỉnh vị trí/xoay từng tàu trước khi nhấn Sẵn sàng.',
          },
        ],
        table: {
          caption: 'Biên chế chuẩn 5 Chiến hạm (Tổng 17 điểm trúng)',
          headers: ['Chiến hạm', 'Chiều dài', 'Đặc điểm'],
          rows: [
            ['Tàu Sân Bay (Carrier)', '5 ô', 'Kỳ hạm lớn nhất trong hạm đội'],
            ['Thiết Giáp Hạm (Battleship)', '4 ô', 'Hỏa lực hạng nặng'],
            ['Tàu Tuần Dương (Cruiser)', '3 ô', 'Tác chiến tầm trung'],
            ['Tàu Ngầm (Submarine)', '3 ô', 'Khó dò tìm trên radar'],
            ['Tàu Khu Trục (Destroyer)', '2 ô', 'Nhỏ gọn, khó săn cuối trận'],
          ],
        },
      },
      {
        id: 'special',
        label: 'Khai hỏa & Radar 3D',
        items: [
          {
            title: 'Luân phiên bắn tọa độ',
            detail:
              'Khi cả hai bên đã khóa đội hình, Chủ phòng khai hỏa trước. Mỗi lượt bấm trực tiếp 1 ô chưa bắn trên lưới radar địch: trúng thân tàu bốc lửa đỏ (HIT), trượt nổ bọt nước trắng (MISS).',
          },
          {
            title: 'Thông báo Đánh chìm tàu',
            detail:
              'Khi tất cả các ô của một chiến hạm địch đều bị bắn trúng, hệ thống thông báo chính xác tên con tàu vừa bị đánh chìm và hiển thị nguyên thân tàu đó trên radar.',
          },
        ],
      },
      {
        id: 'endgame',
        label: 'Điều kiện chiến thắng',
        items: [
          {
            title: 'Tiêu diệt toàn bộ 5 chiến hạm',
            detail:
              'Người đầu tiên đánh chìm đủ cả 5 tàu (17 ô trúng) của đối phương giành chiến thắng tuyệt đối và toàn bộ bản đồ 2 bên sẽ được lật mở.',
          },
        ],
      },
    ],
  },

  uno: {
    gameType: 'uno',
    authorityBadge: 'Chuẩn Luật Chính Thức Mattel (108 Lá)',
    quickFacts: [
      { label: 'Sĩ số', value: '2–6 người (AI & Bạn bè)' },
      { label: 'Bộ bài', value: '108 lá chuẩn Mattel' },
      { label: 'Khởi đầu', value: '7 lá/người' },
      { label: 'Mục tiêu', value: 'Đánh hết bài đầu tiên' },
    ],
    keyDistinction:
      'Áp dụng đúng chuẩn Mattel: ván 2 người lá Đảo Chiều (Reverse) có tác dụng như Mất Lượt (Skip); lá Đổi Màu +4 hỗ trợ luật Khiếu nại (Challenge) rút 4 hoặc rút 6!',
    tabs: [
      {
        id: 'core',
        label: 'Bộ bài 108 lá & Luật đánh',
        items: [
          {
            title: 'Cấu trúc chuẩn 108 lá & Chia 7 lá',
            detail:
              '4 màu Đỏ, Vàng, Xanh Lá, Xanh Dương (mỗi màu có 1 lá 0, hai bộ 1–9, hai lá Skip, hai lá Reverse, hai lá +2) cộng thêm 4 lá Wild và 4 lá Wild +4. Mỗi người nhận 7 lá úp riêng tư.',
          },
          {
            title: 'Cách đánh & Rút bài',
            detail:
              'Bạn chỉ được đánh lá trùng Màu đang hiệu lực, trùng Số/Biểu tượng với lá trên cùng cọc bỏ, hoặc đánh lá Wild / Wild +4. Nếu không đánh, bấm cọc rút lấy 1 lá: nếu lá vừa rút đánh được, bạn có quyền đánh ngay hoặc Bỏ qua lượt.',
          },
        ],
      },
      {
        id: 'special',
        label: 'Thẻ chức năng, Hô UNO & Khiếu nại +4',
        items: [
          {
            title: 'Luật 2 người với lá Reverse (Đảo chiều)',
            detail:
              'Ở bàn 3–6 người, Reverse đổi chiều đánh ngược/thuận kim đồng hồ. Ở bàn đúng 2 người, Reverse có tác dụng y hệt Skip: đối thủ mất lượt và bạn được đi tiếp ngay.',
          },
          {
            title: 'Hô "UNO!" & Bắt lỗi +2 lá',
            detail:
              'Khi đánh xuống còn đúng 1 lá bài, hãy bấm Hô UNO! Nếu quên hô trước khi người khác hành động, bất kỳ đối thủ nào bấm Bắt lỗi UNO sẽ khiến bạn phải rút phạt ngay 2 lá.',
          },
          {
            title: 'Luật Khiếu nại (Challenge) lá Wild +4 chuẩn Mattel',
            detail:
              'Wild +4 hợp lệ nhất khi bạn không có lá nào trùng Màu hiện tại. Nạn nhân bị đánh +4 có thể chọn Chấp nhận (rút 4 & mất lượt) hoặc Khiếu nại: nếu người đánh +4 thực sự giấu màu hợp lệ, chính người đó phải rút 4 lá; nếu tố sai, người khiếu nại bị phạt rút tới 6 lá!',
          },
        ],
      },
      {
        id: 'endgame',
        label: 'Kết thúc ván đấu',
        items: [
          {
            title: 'Hết bài về nhất',
            detail:
              'Người đầu tiên đánh hết lá cuối cùng trên tay giành chiến thắng ngay lập tức (kể cả khi lá cuối là thẻ chức năng).',
          },
        ],
      },
    ],
  },

  explodingkittens: {
    gameType: 'explodingkittens',
    authorityBadge: 'Chuẩn Exploding Kittens Original Edition',
    quickFacts: [
      { label: 'Sĩ số', value: '2–5 người (AI & Bạn bè)' },
      { label: 'Khởi đầu', value: '7 lá + 1 Gỡ Bom (Defuse)' },
      { label: 'Số bom', value: 'Số người chơi − 1' },
      { label: 'Mục tiêu', value: 'Sống sót cuối cùng' },
    ],
    keyDistinction:
      'Mỗi lượt bạn đánh 0 hoặc nhiều lá chức năng rồi BẮT BUỘC rút 1 lá để kết thúc lượt (trừ khi Skip/Attack). Gỡ bom thành công cho phép chọn chính xác vị trí bí mật nhét bom lại vào cọc bài!',
    tabs: [
      {
        id: 'core',
        label: 'Cấu trúc lượt chơi & Gỡ Bom',
        items: [
          {
            title: 'Khởi đầu công bằng',
            detail:
              'Mỗi người được chia 7 lá ngẫu nhiên cộng chắc chắn 1 lá Gỡ Bom (Defuse). Số lượng Mèo Nổ (Exploding Kittens) trộn vào cọc rút luôn bằng (số người − 1) để chắc chắn còn đúng 1 người sống sót.',
          },
          {
            title: 'Chơi bài rồi Rút 1 lá cuối lượt',
            detail:
              'Bạn có thể chơi bao nhiêu lá chức năng hoặc cặp Mèo tùy thích trong lượt của mình, sau đó bấm Rút 1 lá từ cọc bài để kết thúc lượt.',
          },
        ],
      },
      {
        id: 'special',
        label: 'Chức năng các lá bài & Chặn Nope',
        items: [
          {
            title: 'Gỡ Bom (Defuse) & Gài vị trí bí mật',
            detail:
              'Nếu rút trúng Mèo Nổ mà có lá Defuse, bạn không nổ mà được bí mật chọn chính xác vị trí (từ vị trí 0 trên cùng đến đáy cọc) để gài quả bom lại vào cọc bài.',
          },
          {
            title: 'Attack cộng dồn, Skip, Favor, Shuffle & See the Future',
            detail:
              'Skip bỏ qua rút 1 lượt; Attack kết thúc lượt không rút và ép người kế tiếp đi 2 lượt (chồng thêm Attack thành 4, 6 lượt!); See the Future soi bí mật 3 lá đầu cọc; Shuffle xáo lại cọc; Favor ép 1 đối thủ tự chọn 1 lá đưa cho bạn; đánh 2 lá Mèo giống nhau để trộm ngẫu nhiên 1 lá của đối thủ.',
          },
          {
            title: 'Lá Chặn (Nope!) phản công tức thời',
            detail:
              'Khi có đối thủ giữ lá Nope, mọi hành động (trừ Mèo Nổ và Defuse) đều mở cửa sổ phản ứng nhanh cho phép chặn ngược (hoặc dùng Nope chồng lên Nope để vô hiệu hóa nhau!).',
          },
        ],
      },
      {
        id: 'endgame',
        label: 'Phát nổ & Chiến thắng',
        items: [
          {
            title: 'Người sống sót duy nhất thắng cuộc',
            detail:
              'Ai rút phải Mèo Nổ khi không còn Defuse sẽ phát nổ và bị loại ngay lập tức. Người cuối cùng còn sống trên bàn giành chiến thắng!',
          },
        ],
      },
    ],
  },

  dominoes: {
    gameType: 'dominoes',
    authorityBadge: 'Chuẩn Quốc Tế Double-Six (28 Quân)',
    quickFacts: [
      { label: 'Sĩ số', value: '2–4 người (AI & Bạn bè)' },
      { label: 'Bộ cờ', value: '28 quân [0|0] → [6|6]' },
      { label: 'Chia bài', value: '7 quân (2p) · 5 quân (3–4p)' },
      { label: 'Mục tiêu', value: 'Hết quân hoặc ít nút nhất' },
    ],
    keyDistinction:
      'Người giữ quân Đôi (Bò) lớn nhất đi đầu tiên; khi bí nước bắt buộc phải bốc thêm quân từ Nọc (Boneyard) trước khi được quyền Bỏ lượt.',
    tabs: [
      {
        id: 'core',
        label: 'Chia quân & Nối chuỗi',
        items: [
          {
            title: 'Bộ 28 quân Double-Six & Người mở bàn',
            detail:
              'Chia 7 quân/người (bàn 2 người) hoặc 5 quân/người (bàn 3–4 người), các quân còn lại úp làm Nọc (Boneyard). Người sở hữu quân Đôi lớn nhất ([6|6], [5|5]...) được đánh quân đầu tiên.',
          },
          {
            title: 'Ghép khớp 2 đầu chuỗi',
            detail:
              'Mỗi lượt chọn 1 quân trên tay có đầu chấm khớp với 1 trong 2 đầu hở (Trái hoặc Phải) của chuỗi Domino đang uốn lượn trên bàn 3D và thả vào đầu tương ứng.',
          },
        ],
      },
      {
        id: 'special',
        label: 'Luật Bốc Nọc & Bỏ lượt',
        items: [
          {
            title: 'Bắt buộc Bốc Nọc khi không có quân khớp',
            detail:
              'Nếu không có quân nào khớp 2 đầu bàn trong khi Nọc vẫn còn quân, bạn phải bấm Bốc Nọc từng quân cho đến khi có quân đánh được hoặc Nọc cạn sạch.',
          },
          {
            title: 'Bỏ lượt (Pass) khi hết Nọc',
            detail:
              'Chỉ được phép Bỏ lượt khi vừa không có nước đi hợp lệ, vừa không còn quân nào trong Nọc.',
          },
        ],
      },
      {
        id: 'endgame',
        label: 'Domino & Khóa bàn đếm nút',
        items: [
          {
            title: 'Thắng trực tiếp (Domino!)',
            detail:
              'Người đầu tiên đánh hết sạch quân trên tay thắng ngay lập tức.',
          },
          {
            title: 'Khóa bàn (Blocked Game)',
            detail:
              'Nếu tất cả người chơi đều phải Bỏ lượt liên tiếp một vòng (không ai đi tiếp được), tất cả lật bài cộng tổng số chấm còn trên tay — người có tổng chấm THẤP NHẤT chiến thắng (hòa chấm xử Hòa).',
          },
        ],
      },
    ],
  },

  splendor: {
    gameType: 'splendor',
    authorityBadge: 'Chuẩn Luật Chính Thức Asmodee / Space Cowboys',
    quickFacts: [
      { label: 'Sĩ số', value: '2–4 người (AI & Bạn bè)' },
      { label: 'Kho đá quý', value: '4 / 5 / 7 viên mỗi màu' },
      { label: 'Giới hạn tay', value: 'Tối đa 10 chip · 3 thẻ giữ' },
      { label: 'Mục tiêu', value: '≥ 15 điểm Uy tín (Vòng cuối)' },
    ],
    keyDistinction:
      'Quy đổi kho đá theo đúng sĩ số (2p: 4, 3p: 5, 4p: 7 + 5 Vàng), chỉ được lấy 2 viên cùng màu khi kho còn ≥ 4, và khi có người đạt ≥ 15 điểm vẫn đánh nốt vòng cuối để mọi người đủ lượt bằng nhau!',
    tabs: [
      {
        id: 'core',
        label: '4 Hành động trong lượt',
        items: [
          {
            title: 'Mỗi lượt chọn duy nhất 1 trong 4 hành động',
            detail:
              '(1) Lấy 3 chip đá quý khác màu; (2) Lấy 2 chip CÙNG MÀU (chỉ hợp lệ khi chồng đá màu đó trong kho đang còn từ 4 viên trở lên); (3) Giữ chỗ 1 thẻ mỏ (tối đa giữ 3 thẻ) và nhận 1 chip Vàng đa năng; (4) Mua 1 thẻ mỏ công khai hoặc thẻ đang giữ.',
          },
          {
            title: 'Giảm giá vĩnh viễn từ Thẻ Mỏ & Chip Vàng',
            detail:
              'Mỗi thẻ mỏ bạn đã mua cung cấp vĩnh viễn 1 viên giảm giá theo màu của thẻ đó cho mọi lần mua sau. Chip Vàng (Gold) có thể thay thế cho bất kỳ màu đá quý nào còn thiếu.',
          },
        ],
      },
      {
        id: 'special',
        label: 'Giới hạn 10 Chip & Đón Quý Tộc',
        items: [
          {
            title: 'Giới hạn tối đa 10 chip trên tay',
            detail:
              'Cuối lượt, nếu tổng số chip (kể cả Vàng) bạn đang cầm vượt quá 10 viên, bạn bắt buộc phải trả bớt về kho cho đến khi còn đúng 10 viên.',
          },
          {
            title: 'Thẻ Quý Tộc (Nobles — +3 điểm Uy tín)',
            detail:
              'Số thẻ Quý tộc trên bàn luôn bằng (số người + 1). Cuối lượt, nếu tổng màu giảm giá từ các thẻ bạn đã mua đáp ứng yêu cầu của Quý tộc, Quý tộc tự động ghé thăm bạn (+3 điểm, tối đa 1 Quý tộc mỗi lượt).',
          },
        ],
      },
      {
        id: 'endgame',
        label: 'Cán mốc 15 điểm & Hòa điểm',
        items: [
          {
            title: 'Vòng đấu cuối công bằng lượt',
            detail:
              'Ngay khi có người chạm mốc ≥ 15 điểm Uy tín, vòng cuối được kích hoạt cho tới hết lượt của người ngồi cuối bàn để bảo đảm mọi người chơi số lượt bằng nhau.',
          },
          {
            title: 'Tiêu chí phân định khi đồng điểm',
            detail:
              'Người có tổng điểm Uy tín cao nhất thắng. Nếu có từ 2 người bằng điểm cao nhất, người mua ÍT thẻ phát triển hơn (hiệu quả cao hơn) sẽ giành chiến thắng!',
          },
        ],
      },
    ],
  },

  catan: {
    gameType: 'catan',
    authorityBadge: 'Chuẩn Luật Settlers of Catan Quốc Tế',
    quickFacts: [
      { label: 'Sĩ số', value: '2–4 người (AI & Bạn bè)' },
      { label: 'Bản đồ', value: '19 lục giác · 9 Cảng biển' },
      { label: 'Thưởng lớn', value: 'Đường Dài +2 · Quân Mạnh +2' },
      { label: 'Mục tiêu', value: '10 Điểm Chiến Thắng (VP)' },
    ],
    keyDistinction:
      'Áp dụng đầy đủ Quy tắc Khoảng cách khi đặt Làng, vòng rắn khởi đầu nhận tài nguyên từ Làng thứ 2, tung ra 7 bỏ nửa bài nếu > 7 lá + dời Tướng cướp, và 2 danh hiệu +2 VP.',
    tabs: [
      {
        id: 'core',
        label: 'Khởi đầu vòng rắn & Thu hoạch',
        items: [
          {
            title: 'Đặt 2 Làng & 2 Đường theo vòng rắn',
            detail:
              'Người chơi lần lượt đặt Làng 1 + Đường 1 theo chiều xuôi, sau đó đặt Làng 2 + Đường 2 theo chiều ngược. Mọi Làng phải tuân thủ Quy tắc Khoảng cách: không có Làng/Thành phố nào khác ở các đỉnh liền kề (cách nhau tối thiểu 2 cạnh). Làng 2 tặng ngay 1 tài nguyên từ mỗi ô địa hình tiếp giáp.',
          },
          {
            title: 'Tung 2 xúc xắc sản xuất tài nguyên',
            detail:
              'Đầu lượt tung 2 xúc xắc: mọi ô địa hình có số trùng tổng xúc xắc (và không bị Tướng cướp đứng chặn) sẽ sinh 1 tài nguyên cho mỗi Làng và 2 tài nguyên cho mỗi Thành phố tiếp giáp.',
          },
        ],
        table: {
          caption: 'Bảng Chi Phí Xây Dựng Chuẩn Catan',
          headers: ['Công trình / Thẻ', 'Chi phí tài nguyên', 'Điểm VP'],
          rows: [
            ['Đường (Road)', '1 Gỗ + 1 Gạch', '0 (≥5 cạnh liên tục: +2 VP)'],
            ['Làng (Settlement)', '1 Gỗ + 1 Gạch + 1 Cừu + 1 Lúa', '+1 VP'],
            ['Thành phố (City)', '2 Lúa + 3 Quặng (nâng từ Làng)', '+2 VP'],
            ['Thẻ Phát triển', '1 Cừu + 1 Lúa + 1 Quặng', 'Hiệp sĩ / Điểm ẩn / Tài nguyên'],
          ],
        },
      },
      {
        id: 'special',
        label: 'Số 7 Tướng Cướp, Cảng & Thẻ Phát triển',
        items: [
          {
            title: 'Tung ra 7 & Tướng Cướp (Robber)',
            detail:
              'Ai đang giữ hơn 7 lá tài nguyên phải bỏ đi một nửa (làm tròn xuống). Sau đó người đang đi chuyển Tướng cướp sang 1 ô lục giác khác để khóa sản lượng ô đó và cướp ngẫu nhiên 1 tài nguyên từ đối thủ đứng cạnh.',
          },
          {
            title: 'Giao dịch Ngân hàng, Cảng biển & Đổi với bạn',
            detail:
              'Tỷ lệ đổi mặc định với ngân hàng là 4:1; sở hữu Cảng 3:1 giảm còn 3:1; sở hữu Cảng chuyên biệt giảm còn 2:1. Bạn cũng có thể đăng đề nghị trao đổi trực tiếp với người chơi khác.',
          },
          {
            title: 'Thẻ Phát triển (Development Cards)',
            detail:
              'Mỗi lượt chỉ được đánh tối đa 1 thẻ Phát triển và không đánh thẻ vừa mua ngay trong lượt (trừ thẻ +1 VP bí mật được cộng thẳng khi đủ 10 VP).',
          },
        ],
      },
      {
        id: 'endgame',
        label: 'Danh hiệu thưởng & Cán mốc 10 VP',
        items: [
          {
            title: 'Con Đường Dài Nhất & Đội Quân Mạnh Nhất',
            detail:
              'Người đầu tiên xây chuỗi Đường liên tục ≥ 5 đoạn nhận +2 VP (Con Đường Dài Nhất); người đầu tiên đánh ≥ 3 thẻ Hiệp sĩ nhận +2 VP (Đội Quân Mạnh Nhất). Danh hiệu sẽ chuyển chủ nếu có người vượt qua kỷ lục hiện tại.',
          },
          {
            title: 'Chiến thắng ở mốc 10 Điểm Chiến Thắng',
            detail:
              'Ngay khi đạt từ 10 VP trở lên trong lượt của mình (gồm Làng, Thành phố, danh hiệu thưởng và thẻ VP ẩn), bạn lập tức giành chiến thắng!',
          },
        ],
      },
    ],
  },

  codenames: {
    gameType: 'codenames',
    authorityBadge: 'Chuẩn Luật Vlaada Chvátil / CGE (25 Thẻ)',
    quickFacts: [
      { label: 'Sĩ số', value: '4–10 người (2 đội Đỏ/Xanh)' },
      { label: 'Bàn thẻ', value: '5×5 = 25 mật danh tiếng Việt' },
      { label: 'Phân bổ', value: '9 đi trước · 8 đi sau · 7 Dân · 1 Sát thủ' },
      { label: 'Mục tiêu', value: 'Mở hết mật danh đội mình' },
    ],
    keyDistinction:
      'Chỉ 2 Đội trưởng (Spymaster) nhìn thấy bản đồ màu bí mật trên bàn 3D. Điệp viên mở trúng thẻ Sát Thủ Đen sẽ khiến cả đội THUA NGAY LẬP TỨC!',
    tabs: [
      {
        id: 'core',
        label: 'Vai trò 2 Đội & Gợi ý Mật mã',
        items: [
          {
            title: 'Đội trưởng (Spymaster) & Điệp viên hiện trường',
            detail:
              'Mỗi đội Đỏ và Xanh có 1 Đội trưởng nắm sơ đồ màu bí mật của 25 thẻ từ và các Điệp viên trực tiếp đoán thẻ. Đội đi trước phải tìm 9 mật danh, đội đi sau tìm 8 mật danh.',
          },
          {
            title: 'Quy tắc đưa Gợi ý (1 Từ + 1 Số)',
            detail:
              'Đội trưởng gửi đúng 1 từ gợi ý (không trùng từ đang úp trên bàn) kèm con số N biểu thị số thẻ liên quan. Đội mình được đoán tối đa N + 1 lần trong lượt đó (hoặc không giới hạn nếu số là 0).',
          },
        ],
      },
      {
        id: 'special',
        label: 'Kết quả mỗi lần lật thẻ',
        items: [
          {
            title: 'Đoán đúng thẻ đội mình',
            detail:
              'Thẻ lật sang màu đội bạn và bạn được tiếp tục đoán (cho tới hết N + 1 lượt) hoặc bấm Kết thúc lượt (bắt buộc phải đoán ít nhất 1 thẻ trước khi dừng).',
          },
          {
            title: 'Đoán nhầm Dân thường hoặc Điệp viên đối thủ',
            detail:
              'Lượt của đội bạn chấm dứt ngay lập tức. Nếu mở trúng thẻ của đội địch, thẻ đó được tính điểm luôn cho đối phương!',
          },
        ],
      },
      {
        id: 'endgame',
        label: 'Thẻ Sát Thủ & Chiến thắng',
        items: [
          {
            title: 'Mở hết mật danh đội mình',
            detail:
              'Đội nào có toàn bộ 9 (hoặc 8) thẻ điệp viên của mình được lật mở trước giành chiến thắng ngay lập tức.',
          },
          {
            title: 'Bẫy Sát Thủ Đen (Assassin)',
            detail:
              'Nếu Điệp viên lật trúng 1 thẻ Sát Thủ màu đen duy nhất trên bàn, ván đấu kết thúc ngay lập tức và đội đối thủ giành chiến thắng!',
          },
        ],
      },
    ],
  },

  spyfall: {
    gameType: 'spyfall',
    authorityBadge: 'Chuẩn Luật Spyfall (24 Địa Điểm · 8 Phút)',
    quickFacts: [
      { label: 'Sĩ số', value: '4–10 người (Bạn bè + Voice)' },
      { label: 'Thời lượng', value: 'Đồng hồ 8 phút mỗi ván' },
      { label: 'Bí mật', value: '1 Gián điệp · 24 Địa điểm' },
      { label: 'Mục tiêu', value: 'Bắt Gián điệp hoặc đoán Địa điểm' },
    ],
    keyDistinction:
      'Tố cáo giữa giờ CHỈ THÀNH CÔNG KHI ĐỒNG THUẬN 100% toàn bộ người chơi còn lại; trong khi Gián điệp có thể bất ngờ tự lộ diện đoán đúng 1/24 Địa điểm để lật kèo thắng ngay!',
    tabs: [
      {
        id: 'core',
        label: 'Chia hồ sơ mật & Hỏi đáp vòng tròn',
        items: [
          {
            title: 'Hồ sơ Địa điểm & Vai trò',
            detail:
              'Hệ thống bốc ngẫu nhiên 1 trong 24 Địa điểm tiếng Việt và chọn bí mật 1 Gián điệp. Tất cả Đặc vụ đều biết Địa điểm chung kèm 1 vai trò cụ thể; riêng Gián điệp không biết mình đang ở đâu.',
          },
          {
            title: 'Đặt câu hỏi truy vấn qua Voice/Chat',
            detail:
              'Người đang cầm đèn rọi đặt 1 câu hỏi kín kẽ cho người khác rồi chuyển lượt đèn rọi cho người đó (không hỏi ngược lại ngay người vừa hỏi mình).',
          },
        ],
      },
      {
        id: 'special',
        label: 'Tố cáo giữa giờ & Gián điệp đoán Địa điểm',
        items: [
          {
            title: 'Tố cáo giữa ván (1 lần/người · Cần 100% đồng thuận)',
            detail:
              'Mỗi người được phép tố cáo tối đa 1 lần trong ván. Mọi người trừ bị cáo bỏ phiếu Đồng ý hoặc Phản đối: chỉ khi 100% đồng ý, bị cáo mới bị lật bài (đúng Gián điệp → Đặc vụ thắng; oan người vô tội → Gián điệp thắng ngay!).',
          },
          {
            title: 'Gián điệp đoán Địa điểm bất kỳ lúc nào',
            detail:
              'Nếu đã nghe lỏm đủ manh mối, Gián điệp có thể mở danh sách 24 Địa điểm và chốt đáp án ngay lập tức: đoán đúng thắng luôn, đoán sai thua ngay!',
          },
        ],
      },
      {
        id: 'endgame',
        label: 'Hết giờ 8 phút & Bỏ phiếu cuối cùng',
        items: [
          {
            title: 'Bỏ phiếu chung cuộc khi hết giờ',
            detail:
              'Khi đồng hồ 8 phút về 00:00, tất cả mọi người cùng bỏ phiếu chỉ mặt nghi phạm cuối cùng. Nếu Gián điệp nhận số phiếu cao nhất duy nhất, phe Đặc vụ chiến thắng; ngược lại Gián điệp trốn thoát thành công!',
          },
        ],
      },
    ],
  },

  avalon: {
    gameType: 'avalon',
    authorityBadge: 'Chuẩn The Resistance: Avalon (Don Eskridge)',
    quickFacts: [
      { label: 'Sĩ số', value: '5–10 người (Không loại sớm)' },
      { label: 'Nhiệm vụ', value: '5 Nhiệm vụ (Thắng 3/5)' },
      { label: 'Vai đặc biệt', value: 'Merlin · Percival · Sát thủ · Morgana' },
      { label: 'Cao trào', value: 'Ám sát Merlin ở phút chót' },
    ],
    keyDistinction:
      'Không một ai bị loại sớm phải ngồi xem. Nhiệm vụ thứ 4 ở bàn từ 7 người trở lên cần 2 phiếu Phá mới thất bại, và nếu Phe Thiện thắng 3 nhiệm vụ thì Sát Thủ vẫn còn 1 phát ám sát Merlin để lật kèo!',
    tabs: [
      {
        id: 'core',
        label: 'Chia phe, Tầm nhìn & Sĩ số Nhiệm vụ',
        items: [
          {
            title: 'Tầm nhìn bí mật đêm đầu tiên',
            detail:
              'Merlin (Phe Thiện) biết tất cả Phe Ác ngoại trừ Mordred. Percival (Phe Thiện) nhìn thấy 2 cái tên gồm Merlin và Morgana nhưng không biết ai thật ai giả. Phe Ác (trừ Oberon) nhận mặt nhau.',
          },
        ],
        table: {
          caption: 'Sĩ số Phe Thiện/Ác & Số người đi mỗi Nhiệm vụ chuẩn Avalon',
          headers: ['Sĩ số bàn', 'Thiện / Ác', 'Đội hình 5 Nhiệm vụ (NV1 → NV5)'],
          rows: [
            ['5 người', '3 Thiện · 2 Ác', '2 · 3 · 2 · 3 · 3'],
            ['6 người', '4 Thiện · 2 Ác', '2 · 3 · 4 · 3 · 4'],
            ['7 người', '4 Thiện · 3 Ác', '2 · 3 · 3 · 4* (2 Phá) · 4'],
            ['8–10 người', '5–6 Thiện · 3–4 Ác', '3 · 4 · 4 · 5* (2 Phá) · 5'],
          ],
        },
      },
      {
        id: 'special',
        label: 'Lập đội, Biểu quyết & Làm Nhiệm vụ',
        items: [
          {
            title: 'Đề cử Đội hình & Bỏ phiếu Công khai',
            detail:
              'Thủ lĩnh (giữ Vương miện vàng) chọn đủ số hiệp sĩ đi làm Nhiệm vụ, sau đó cả bàn cùng bỏ phiếu Đồng ý / Phản đối. Cần quá bán Đồng ý đội hình mới xuất kích; nếu bị bác bỏ 5 lần liên tiếp trong cùng 1 Nhiệm vụ, Phe Ác thắng ngay lập tức!',
          },
          {
            title: 'Bỏ phiếu Nhiệm vụ Bí mật',
            detail:
              'Chỉ thành viên trong đội đi Nhiệm vụ được bỏ phiếu kín: Hiệp sĩ Phe Thiện BẮT BUỘC phải chọn Thành công; Phe Ác được chọn Thành công hoặc Phá hoại. Chỉ cần 1 phiếu Phá (hoặc 2 phiếu Phá ở NV4 bàn ≥ 7 người) là Nhiệm vụ thất bại.',
          },
        ],
      },
      {
        id: 'endgame',
        label: '3/5 Nhiệm vụ & Phát Ám Sát Merlin',
        items: [
          {
            title: 'Phe Ác thắng trực tiếp',
            detail:
              'Khi làm hỏng 3 trong 5 Nhiệm vụ hoặc khiến 5 đề cử đội hình liên tiếp bị bác bỏ.',
          },
          {
            title: 'Cao trào Ám sát Merlin',
            detail:
              'Khi Phe Thiện hoàn thành 3 Nhiệm vụ thành công, Sát Thủ (Assassin) được chọn chỉ mặt 1 người thuộc Phe Thiện: nếu đoán đúng Merlin, Phe Ác lật kèo chiến thắng ngoạn mục; đoán sai Phe Thiện toàn thắng!',
          },
        ],
      },
    ],
  },
};
