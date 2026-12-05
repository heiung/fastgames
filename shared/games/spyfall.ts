import type { EngineSeat, RoomSettings } from '../types';

export interface SpyfallLocation {
  id: string;
  name: string;
  roles: string[];
}

export interface SpyfallAccusationResult {
  seq: number;
  accuserId: string;
  targetId: string;
  approved: boolean;
  votes: Record<string, 'AGREE' | 'DISAGREE'>;
}

export interface SpyfallState {
  phase: 'QUESTIONING' | 'ACCUSATION_VOTE' | 'FINAL_VOTE' | 'GAME_OVER';
  locations: string[];
  secretLocation: string;
  spyPlayerId: string;
  players: Array<{
    seatIndex: number;
    playerId: string;
    name: string;
    color: string;
    role: string;
    hasUsedAccusation: boolean;
  }>;
  questionerSeat: number;
  lastAskedSeat: number | null;
  roundDeadline: number;
  accusation: {
    accuserId: string;
    targetId: string;
    votes: Record<string, 'AGREE' | 'DISAGREE'>;
  } | null;
  lastAccusationResult: SpyfallAccusationResult | null;
  finalVotes: Record<string, string>;
  roundNumber: number;
  logs: string[];
  winnerTeam: 'AGENTS' | 'SPY' | null;
  winningPlayerIds: string[];
  winReason: string | null;
}

export interface SpyfallViewState {
  phase: SpyfallState['phase'];
  locations: string[];
  mySecret: { isSpy: boolean; location: string | null; role: string } | null;
  revealedLocation: string | null;
  revealedSpyId: string | null;
  players: Array<{
    seatIndex: number;
    playerId: string;
    name: string;
    color: string;
    hasUsedAccusation: boolean;
    revealedRole: string | null;
  }>;
  questionerSeat: number;
  lastAskedSeat: number | null;
  roundDeadline: number;
  accusation: SpyfallState['accusation'];
  lastAccusationResult: SpyfallAccusationResult | null;
  finalVotes: Record<string, string>;
  roundNumber: number;
  logs: string[];
  winnerTeam: 'AGENTS' | 'SPY' | null;
  winningPlayerIds: string[];
  winReason: string | null;
}

export const SPYFALL_LOCATIONS: readonly SpyfallLocation[] = [
  {
    id: 'airport',
    name: 'Sân Bay Quốc Tế',
    roles: [
      'Cơ trưởng',
      'Tiếp viên hàng không',
      'Nhân viên hải quan',
      'Hành khách VIP',
      'Kỹ sư bảo trì máy bay',
      'Kiểm soát không lưu',
      'Nhân viên bốc xếp hành lý',
      'An ninh soi chiếu',
    ],
  },
  {
    id: 'hospital',
    name: 'Bệnh Viện Đa Khoa',
    roles: [
      'Bác sĩ phẫu thuật',
      'Y tá trực cấp cứu',
      'Dược sĩ',
      'Bệnh nhân nội trú',
      'Bác sĩ gây mê',
      'Nhân viên tiếp nhận',
      'Kỹ thuật viên X-quang',
      'Người nhà chăm bệnh',
    ],
  },
  {
    id: 'submarine',
    name: 'Tàu Ngầm Hạt Nhân',
    roles: [
      'Thuyền trưởng tàu ngầm',
      'Kỹ thuật viên Sonar',
      'Kỹ sư lò phản ứng',
      'Hoa tiêu dẫn đường',
      'Đầu bếp khoang tàu',
      'Sĩ quan ngư lôi',
      'Nhân viên điện đài',
      'Quân y trên tàu',
    ],
  },
  {
    id: 'bank',
    name: 'Ngân Hàng Trung Ương',
    roles: [
      'Giám đốc chi nhánh',
      'Giao dịch viên',
      'Bảo vệ kho tiền',
      'Khách hàng gửi tiết kiệm',
      'Chuyên viên thẩm định',
      'Nhân viên áp tải tiền',
      'Kiểm toán viên',
      'Kẻ khả nghi quanh quầy',
    ],
  },
  {
    id: 'theater',
    name: 'Nhà Hát Lớn',
    roles: [
      'Đạo diễn sân khấu',
      'Ca sĩ Opera chính',
      'Nhạc trưởng dàn nhạc',
      'Kỹ thuật viên ánh sáng',
      'Chuyên viên hóa trang',
      'Khán giả hàng ghế đầu',
      'Nhân viên soát vé',
      'Nhà phê bình nghệ thuật',
    ],
  },
  {
    id: 'floating_market',
    name: 'Chợ Nổi Miền Tây',
    roles: [
      'Chủ ghe trái cây',
      'Người lái đò du lịch',
      'Cô bán hủ tiếu ghe',
      'Thương lái thu mua',
      'Du khách chụp ảnh',
      'Hướng dẫn viên địa phương',
      'Thợ sửa máy đuôi tôm',
      'Người bán cà phê dạo',
    ],
  },
  {
    id: 'university',
    name: 'Trường Đại Học',
    roles: [
      'Giáo sư đầu ngành',
      'Sinh viên năm cuối',
      'Thủ thư thư viện',
      'Hiệu trưởng',
      'Trợ giảng thí nghiệm',
      'Bảo vệ cổng trường',
      'Chủ căng-tin sinh viên',
      'Nghiên cứu sinh tiến sĩ',
    ],
  },
  {
    id: 'hotel',
    name: 'Khách Sạn 5 Sao',
    roles: [
      'Lễ tân sảnh chính',
      'Quản lý khách sạn',
      'Nhân viên khuân hành lý',
      'Bếp trưởng nhà hàng',
      'Khách thương gia',
      'Nhân viên buồng phòng',
      'Pha chế quầy Bar',
      'Bảo vệ sảnh VIP',
    ],
  },
  {
    id: 'circus',
    name: 'Rạp Xiếc Lưu Động',
    roles: [
      'Người dẫn chương trình',
      'Nghệ sĩ nhào lộn trên không',
      'Chú hề tung hứng',
      'Ảo thuật gia',
      'Người thuần hóa sư tử',
      'Nhân viên bán bỏng ngô',
      'Kỹ thuật viên dựng lều',
      'Khán giả nhỏ tuổi',
    ],
  },
  {
    id: 'train',
    name: 'Tàu Hỏa Xuyên Việt',
    roles: [
      'Lái tàu đầu máy',
      'Trưởng tàu soát vé',
      'Nhân viên toa ăn uống',
      'Hành khách khoang giường nằm',
      'Kỹ thuật viên đường sắt',
      'Người bán hàng rong sân ga',
      'Nhân viên dọn vệ sinh toa',
      'Nhiếp ảnh gia du lịch',
    ],
  },
  {
    id: 'police_station',
    name: 'Đồn Cảnh Sát',
    roles: [
      'Đội trưởng hình sự',
      'Thám tử điều tra',
      'Cảnh sát trực ban',
      'Chuyên viên pháp y',
      'Luật sư bào chữa',
      'Nhân chứng khai báo',
      'Nghi phạm bị thẩm vấn',
      'Phóng viên tin nóng',
    ],
  },
  {
    id: 'space_station',
    name: 'Trạm Vũ Trụ',
    roles: [
      'Chỉ huy phi hành đoàn',
      'Phi công tàu con thoi',
      'Nhà sinh học không gian',
      'Kỹ sư năng lượng mặt trời',
      'Bác sĩ hàng không vũ trụ',
      'Chuyên gia liên lạc mặt đất',
      'Kỹ thuật viên robot cánh tay',
      'Du khách vũ trụ tỷ phú',
    ],
  },
  {
    id: 'beach',
    name: 'Bãi Biển Nghỉ Dưỡng',
    roles: [
      'Nhân viên cứu hộ bờ biển',
      'Huấn luyện viên lướt sóng',
      'Du khách tắm nắng',
      'Người bán nước dừa tươi',
      'Nhiếp ảnh gia chụp cưới',
      'Thợ lặn san hô',
      'Quản lý khu dù ghế',
      'Khách chơi bóng chuyền bãi biển',
    ],
  },
  {
    id: 'movie_studio',
    name: 'Xưởng Phim Điện Ảnh',
    roles: [
      'Đạo diễn điện ảnh',
      'Diễn viên đóng thế',
      'Quay phim chính',
      'Chuyên viên phục trang',
      'Kỹ thuật viên âm thanh hiện trường',
      'Biên kịch phim',
      'Nhà sản xuất điều hành',
      'Diễn viên quần chúng',
    ],
  },
  {
    id: 'supermarket',
    name: 'Siêu Thị Tổng Hợp',
    roles: [
      'Nhân viên thu ngân',
      'Quản lý siêu thị',
      'Nhân viên sắp xếp kệ hàng',
      'Khách mua sắm cuối tuần',
      'Bảo vệ cổng từ',
      'Đầu bếp quầy thực phẩm tươi',
      'Nhân viên tiếp thị dùng thử',
      'Nhân viên giao nhận kho',
    ],
  },
  {
    id: 'coffee_shop',
    name: 'Quán Cà Phê Phố Cổ',
    roles: [
      'Barista pha chế',
      'Chủ quán cà phê',
      'Nhân viên phục vụ bàn',
      'Khách làm việc tự do',
      'Nhạc công Acoustic',
      'Nhà phê bình ẩm thực',
      'Người giao hạt cà phê rang',
      'Khách du lịch thưởng trà',
    ],
  },
  {
    id: 'museum',
    name: 'Bảo Tàng Lịch Sử',
    roles: [
      'Giám tuyển bảo tàng',
      'Hướng dẫn viên thuyết minh',
      'Bảo vệ phòng cổ vật',
      'Nhà khảo cổ học',
      'Chuyên gia phục chế tranh',
      'Học sinh đi tham quan',
      'Nhà sưu tầm đồ cổ',
      'Nhân viên quầy lưu niệm',
    ],
  },
  {
    id: 'cruise_ship',
    name: 'Tàu Du Lịch Biển',
    roles: [
      'Thuyền trưởng du thuyền',
      'Pha chế quầy hồ bơi',
      'Ca sĩ phòng trà boong tàu',
      'Đầu bếp tiệc Buffet',
      'Hành khách tuần trăng mật',
      'Kỹ sư buồng máy',
      'Bác sĩ trên tàu',
      'Quản lý giải trí boong tàu',
    ],
  },
  {
    id: 'forest_camp',
    name: 'Khu Cắm Trại Rừng',
    roles: [
      'Kiểm lâm trưởng',
      'Hướng dẫn viên sinh tồn',
      'Người dựng lều trại',
      'Nhà thực vật học',
      'Nhiếp ảnh gia thiên nhiên',
      'Đầu bếp nướng BBQ',
      'Khách leo núi đường dài',
      'Nhân viên trạm gác rừng',
    ],
  },
  {
    id: 'stadium',
    name: 'Sân Vận Động',
    roles: [
      'Trọng tài chính',
      'Huấn luyện viên trưởng',
      'Tiền đạo đội bóng',
      'Bình luận viên thể thao',
      'Cổ động viên cuồng nhiệt',
      'Bác sĩ thể thao bên đường biên',
      'Nhân viên chăm sóc mặt cỏ',
      'Phóng viên thể thao',
    ],
  },
  {
    id: 'embassy',
    name: 'Đại Sứ Quán',
    roles: [
      'Ngài Đại sứ',
      'Thư ký ngoại giao',
      'Vệ sĩ an ninh cao cấp',
      'Phiên dịch viên cấp cao',
      'Người xin cấp thị thực',
      'Tùy viên văn hóa',
      'Tài xế xe ngoại giao',
      'Phóng viên quốc tế',
    ],
  },
  {
    id: 'seafood_restaurant',
    name: 'Nhà Hàng Hải Sản',
    roles: [
      'Bếp trưởng hải sản',
      'Phục vụ bàn cao cấp',
      'Chuyên gia rượu vang',
      'Thực khách đặt tiệc VIP',
      'Thu ngân nhà hàng',
      'Ngư dân giao hải sản tươi',
      'Nhân viên rửa chén hậu cần',
      'Quản lý sảnh tiệc',
    ],
  },
  {
    id: 'secret_lab',
    name: 'Phòng Thí Nghiệm Mật',
    roles: [
      'Nhà khoa học trưởng',
      'Kỹ sư trí tuệ nhân tạo',
      'Chuyên gia sinh học phân tử',
      'An ninh sinh trắc học',
      'Kỹ thuật viên bảo trì máy chủ',
      'Thực tập sinh nghiên cứu',
      'Thanh tra an toàn bức xạ',
      'Quản trị dữ liệu mật',
    ],
  },
  {
    id: 'amusement_park',
    name: 'Công Viên Giải Trí',
    roles: [
      'Nhân viên vận hành tàu lượn',
      'Người mặc đồ linh vật',
      'Nhân viên bán vé cổng',
      'Khách chơi nhà ma',
      'Thợ sửa chữa kỹ thuật trò chơi',
      'Người bán kẹo bông gòn',
      'Nhân viên y tế công viên',
      'Bảo vệ tuần tra khuôn viên',
    ],
  },
];

function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function nonSpyIds(state: SpyfallState): string[] {
  return state.players
    .filter((p) => p.playerId !== state.spyPlayerId)
    .map((p) => p.playerId);
}

export function createSpyfallState(
  seats: EngineSeat[],
  _settings?: Partial<RoomSettings>,
  now = Date.now()
): SpyfallState {
  const orderedSeats = [...seats].sort((a, b) => a.seatIndex - b.seatIndex);
  const pickedLoc =
    SPYFALL_LOCATIONS[Math.floor(Math.random() * SPYFALL_LOCATIONS.length)];
  const spyIdx = Math.floor(Math.random() * orderedSeats.length);
  const spySeat = orderedSeats[spyIdx];

  const shuffledRoles = shuffleArray(pickedLoc.roles);
  let roleCursor = 0;

  const players = orderedSeats.map((s) => {
    const isSpy = s.playerId === spySeat.playerId;
    const role = isSpy
      ? 'Gián Điệp'
      : shuffledRoles[roleCursor++ % shuffledRoles.length];
    return {
      seatIndex: s.seatIndex,
      playerId: s.playerId,
      name: s.name,
      color: s.color,
      role,
      hasUsedAccusation: false,
    };
  });

  const starter = players[Math.floor(Math.random() * players.length)];

  return {
    phase: 'QUESTIONING',
    locations: SPYFALL_LOCATIONS.map((l) => l.name),
    secretLocation: pickedLoc.name,
    spyPlayerId: spySeat.playerId,
    players,
    questionerSeat: starter.seatIndex,
    lastAskedSeat: null,
    roundDeadline: now + 480_000,
    accusation: null,
    lastAccusationResult: null,
    finalVotes: {},
    roundNumber: 1,
    logs: [
      `Hồ sơ mật đã được phát. ${starter.name} giữ quyền đặt câu hỏi mở màn (8 phút).`,
    ],
    winnerTeam: null,
    winningPlayerIds: [],
    winReason: null,
  };
}

function resolveAccusation(state: SpyfallState): SpyfallState {
  const acc = state.accusation;
  if (!acc) return state;

  const votersRequired = state.players.length - 1;
  const voteEntries = Object.entries(acc.votes);
  if (voteEntries.length < votersRequired) {
    return state;
  }

  const targetPlayer = state.players.find((p) => p.playerId === acc.targetId);
  const targetName = targetPlayer?.name ?? 'Nghi phạm';
  const allAgreed = voteEntries.every(([, v]) => v === 'AGREE');
  const nextResult: SpyfallAccusationResult = {
    seq: (state.lastAccusationResult?.seq ?? 0) + 1,
    accuserId: acc.accuserId,
    targetId: acc.targetId,
    approved: allAgreed,
    votes: { ...acc.votes },
  };

  if (!allAgreed) {
    return {
      ...state,
      phase: 'QUESTIONING',
      accusation: null,
      lastAccusationResult: nextResult,
      logs: [
        ...state.logs,
        `Tố cáo đối với ${targetName} không đạt đồng thuận 100%. Phiên thẩm vấn tiếp tục.`,
      ].slice(-24),
    };
  }

  // Unanimous agreement -> reveal target!
  if (acc.targetId === state.spyPlayerId) {
    return {
      ...state,
      phase: 'GAME_OVER',
      accusation: null,
      lastAccusationResult: nextResult,
      winnerTeam: 'AGENTS',
      winningPlayerIds: nonSpyIds(state),
      winReason: `Toàn bộ đặc vụ đồng thuận lật tẩy chính xác Gián Điệp ${targetName}! Địa điểm mật: ${state.secretLocation}.`,
      logs: [
        ...state.logs,
        `Đồng thuận 100%! ${targetName} chính là Gián Điệp. Phe Đặc Vụ chiến thắng!`,
      ].slice(-24),
    };
  }

  const spyPlayer = state.players.find((p) => p.playerId === state.spyPlayerId);
  return {
    ...state,
    phase: 'GAME_OVER',
    accusation: null,
    lastAccusationResult: nextResult,
    winnerTeam: 'SPY',
    winningPlayerIds: [state.spyPlayerId],
    winReason: `Đặc vụ đã kết tội nhầm ${targetName} (${targetPlayer?.role ?? 'Vô tội'})! Gián Điệp ${spyPlayer?.name ?? ''} trốn thoát thành công.`,
    logs: [
      ...state.logs,
      `Đồng thuận 100% nhưng ${targetName} là Đặc Vụ vô tội! Gián Điệp chiến thắng.`,
    ].slice(-24),
  };
}

export function applySpyfallAction(
  state: SpyfallState,
  _seatIndex: number,
  actorId: string,
  action: Record<string, unknown>,
  _now = Date.now()
): { state: SpyfallState; error?: string } {
  if (state.phase === 'GAME_OVER') {
    return { state, error: 'Ván đấu đã kết thúc.' };
  }

  const actor = state.players.find((p) => p.playerId === actorId);
  if (!actor) {
    return { state, error: 'Bạn không phải người chơi trong phòng này.' };
  }

  const type = typeof action.type === 'string' ? action.type : '';

  if (type === 'ASK_PLAYER') {
    if (state.phase !== 'QUESTIONING') {
      return { state, error: 'Chỉ có thể chuyển quyền đặt câu hỏi trong pha Thẩm vấn.' };
    }
    if (actor.seatIndex !== state.questionerSeat) {
      return { state, error: 'Hiện không phải lượt đặt câu hỏi của bạn.' };
    }
    const targetSeat = Number(action.targetSeat);
    const target = state.players.find((p) => p.seatIndex === targetSeat);
    if (!target) {
      return { state, error: 'Không tìm thấy người chơi mục tiêu.' };
    }
    if (target.seatIndex === state.questionerSeat) {
      return { state, error: 'Bạn không thể tự đặt câu hỏi cho chính mình.' };
    }
    if (state.players.length > 2 && target.seatIndex === state.lastAskedSeat) {
      return {
        state,
        error: 'Luật chuẩn: Không được hỏi ngược lại ngay người vừa đặt câu hỏi cho bạn.',
      };
    }

    return {
      state: {
        ...state,
        lastAskedSeat: state.questionerSeat,
        questionerSeat: target.seatIndex,
        roundNumber: state.roundNumber + 1,
        logs: [
          ...state.logs,
          `${actor.name} chuyển đèn thẩm vấn sang ${target.name}.`,
        ].slice(-24),
      },
    };
  }

  if (type === 'ACCUSE_PLAYER') {
    if (state.phase !== 'QUESTIONING') {
      return { state, error: 'Chỉ có thể tố cáo trong pha Thẩm vấn.' };
    }
    if (actor.hasUsedAccusation) {
      return { state, error: 'Bạn đã sử dụng hết 1 quyền tố cáo trong ván này.' };
    }
    const targetId = typeof action.targetId === 'string' ? action.targetId : '';
    if (!targetId || targetId === actorId) {
      return { state, error: 'Bạn không thể tự tố cáo chính mình.' };
    }
    const target = state.players.find((p) => p.playerId === targetId);
    if (!target) {
      return { state, error: 'Không tìm thấy nghi phạm để tố cáo.' };
    }

    const nextPlayers = state.players.map((p) =>
      p.playerId === actorId ? { ...p, hasUsedAccusation: true } : p
    );

    const nextState: SpyfallState = {
      ...state,
      phase: 'ACCUSATION_VOTE',
      players: nextPlayers,
      accusation: {
        accuserId: actorId,
        targetId,
        votes: { [actorId]: 'AGREE' },
      },
      logs: [
        ...state.logs,
        `${actor.name} phát lệnh TỐ CÁO ${target.name} là Gián Điệp! Cần đồng thuận 100% để kết tội.`,
      ].slice(-24),
    };

    return { state: resolveAccusation(nextState) };
  }

  if (type === 'VOTE_ACCUSATION') {
    if (state.phase !== 'ACCUSATION_VOTE' || !state.accusation) {
      return { state, error: 'Hiện không có phiên bỏ phiếu tố cáo nào.' };
    }
    if (actorId === state.accusation.targetId) {
      return { state, error: 'Người bị tố cáo không được tham gia bỏ phiếu.' };
    }
    const agree = Boolean(action.agree);
    const nextState: SpyfallState = {
      ...state,
      accusation: {
        ...state.accusation,
        votes: {
          ...state.accusation.votes,
          [actorId]: agree ? 'AGREE' : 'DISAGREE',
        },
      },
    };
    return { state: resolveAccusation(nextState) };
  }

  if (type === 'SPY_GUESS_LOCATION') {
    if (actorId !== state.spyPlayerId) {
      return { state, error: 'Chỉ Gián Điệp mới có quyền lộ diện đoán Địa điểm mật.' };
    }
    const location = typeof action.location === 'string' ? action.location.trim() : '';
    if (!state.locations.includes(location)) {
      return { state, error: 'Địa điểm không nằm trong danh sách 24 địa điểm chuẩn.' };
    }

    if (location === state.secretLocation) {
      return {
        state: {
          ...state,
          phase: 'GAME_OVER',
          winnerTeam: 'SPY',
          winningPlayerIds: [state.spyPlayerId],
          winReason: `Gián Điệp ${actor.name} đã lộ diện và đoán chính xác địa điểm "${state.secretLocation}"!`,
          logs: [
            ...state.logs,
            `Gián Điệp ${actor.name} đoán chuẩn xác địa điểm "${state.secretLocation}" và thắng ngay lập tức!`,
          ].slice(-24),
        },
      };
    }

    return {
      state: {
        ...state,
        phase: 'GAME_OVER',
        winnerTeam: 'AGENTS',
        winningPlayerIds: nonSpyIds(state),
        winReason: `Gián Điệp ${actor.name} đoán sai thành "${location}" (Đáp án đúng: "${state.secretLocation}"). Phe Đặc Vụ thắng!`,
        logs: [
          ...state.logs,
          `Gián Điệp ${actor.name} đoán sai ("${location}"). Địa điểm thật là "${state.secretLocation}"!`,
        ].slice(-24),
      },
    };
  }

  if (type === 'START_FINAL_VOTE') {
    if (state.phase !== 'QUESTIONING') {
      return { state, error: 'Chỉ có thể chuyển sang Bỏ phiếu cuối từ pha Thẩm vấn.' };
    }
    return {
      state: {
        ...state,
        phase: 'FINAL_VOTE',
        accusation: null,
        finalVotes: {},
        logs: [
          ...state.logs,
          `${actor.name} khởi động vòng Bỏ phiếu cuối cùng để chỉ mặt Gián Điệp.`,
        ].slice(-24),
      },
    };
  }

  if (type === 'FINAL_VOTE_CAST') {
    if (state.phase !== 'FINAL_VOTE') {
      return { state, error: 'Hiện không ở vòng Bỏ phiếu cuối cùng.' };
    }
    const targetId = typeof action.targetId === 'string' ? action.targetId : '';
    if (!targetId || targetId === actorId) {
      return { state, error: 'Vui lòng chọn một người chơi khác để bỏ phiếu.' };
    }
    const target = state.players.find((p) => p.playerId === targetId);
    if (!target) {
      return { state, error: 'Người chơi được bỏ phiếu không tồn tại.' };
    }

    const nextVotes: Record<string, string> = {
      ...state.finalVotes,
      [actorId]: targetId,
    };

    if (Object.keys(nextVotes).length < state.players.length) {
      return {
        state: {
          ...state,
          finalVotes: nextVotes,
        },
      };
    }

    // Tally final votes
    const counts: Record<string, number> = {};
    for (const votedTarget of Object.values(nextVotes)) {
      counts[votedTarget] = (counts[votedTarget] ?? 0) + 1;
    }

    let maxVotes = 0;
    let topIds: string[] = [];
    for (const [pid, cnt] of Object.entries(counts)) {
      if (cnt > maxVotes) {
        maxVotes = cnt;
        topIds = [pid];
      } else if (cnt === maxVotes) {
        topIds.push(pid);
      }
    }

    const spyPlayer = state.players.find((p) => p.playerId === state.spyPlayerId);
    if (topIds.length === 1 && topIds[0] === state.spyPlayerId) {
      return {
        state: {
          ...state,
          phase: 'GAME_OVER',
          finalVotes: nextVotes,
          winnerTeam: 'AGENTS',
          winningPlayerIds: nonSpyIds(state),
          winReason: `Bỏ phiếu cuối cùng chỉ mặt chính xác Gián Điệp ${spyPlayer?.name ?? ''} (${maxVotes} phiếu)! Địa điểm: ${state.secretLocation}.`,
          logs: [
            ...state.logs,
            `Kết quả bỏ phiếu cuối: ${spyPlayer?.name ?? ''} bị vạch trần là Gián Điệp! Phe Đặc Vụ thắng.`,
          ].slice(-24),
        },
      };
    }

    const accusedPlayer =
      topIds.length === 1
        ? state.players.find((p) => p.playerId === topIds[0])
        : null;
    const detail =
      topIds.length > 1
        ? 'Phiếu bầu hòa giữa nhiều nghi phạm'
        : `Đa số bầu nhầm ${accusedPlayer?.name ?? 'người vô tội'}`;

    return {
      state: {
        ...state,
        phase: 'GAME_OVER',
        finalVotes: nextVotes,
        winnerTeam: 'SPY',
        winningPlayerIds: [state.spyPlayerId],
        winReason: `${detail}! Gián Điệp ${spyPlayer?.name ?? ''} thoát thân ngoạn mục (Địa điểm: ${state.secretLocation}).`,
        logs: [
          ...state.logs,
          `${detail}. Gián Điệp ${spyPlayer?.name ?? ''} giành chiến thắng!`,
        ].slice(-24),
      },
    };
  }

  return { state, error: 'Hành động không được hỗ trợ.' };
}

export function tickSpyfallState(state: SpyfallState, now: number): SpyfallState | null {
  if (state.phase === 'QUESTIONING' && now >= state.roundDeadline) {
    return {
      ...state,
      phase: 'FINAL_VOTE',
      accusation: null,
      finalVotes: {},
      logs: [
        ...state.logs,
        'Hết giờ 8 phút! Toàn bộ đặc vụ chuyển sang vòng Bỏ phiếu cuối cùng.',
      ].slice(-24),
    };
  }
  return null;
}

export function sanitizeSpyfallState(
  state: SpyfallState,
  viewerId: string | null
): SpyfallViewState {
  const isOver = state.phase === 'GAME_OVER';
  const viewer = viewerId
    ? state.players.find((p) => p.playerId === viewerId) ?? null
    : null;
  const isSpy = viewer ? viewer.playerId === state.spyPlayerId : false;

  return {
    phase: state.phase,
    locations: state.locations,
    mySecret: viewer
      ? {
          isSpy,
          location: isSpy ? null : state.secretLocation,
          role: viewer.role,
        }
      : null,
    revealedLocation: isOver ? state.secretLocation : null,
    revealedSpyId: isOver ? state.spyPlayerId : null,
    players: state.players.map((p) => ({
      seatIndex: p.seatIndex,
      playerId: p.playerId,
      name: p.name,
      color: p.color,
      hasUsedAccusation: p.hasUsedAccusation,
      revealedRole: isOver ? p.role : null,
    })),
    questionerSeat: state.questionerSeat,
    lastAskedSeat: state.lastAskedSeat,
    roundDeadline: state.roundDeadline,
    accusation: state.accusation,
    lastAccusationResult: state.lastAccusationResult
      ? {
          ...state.lastAccusationResult,
          votes: { ...state.lastAccusationResult.votes },
        }
      : null,
    finalVotes: state.finalVotes,
    roundNumber: state.roundNumber,
    logs: state.logs,
    winnerTeam: state.winnerTeam,
    winningPlayerIds: state.winningPlayerIds,
    winReason: state.winReason,
  };
}
