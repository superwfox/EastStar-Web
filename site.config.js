export const site = {
  locale: 'zh-CN',
  brand: { name: 'EastStar', short: 'ES' },
  links: {
    releases: 'https://github.com/superwfox/EastStar/releases/latest',
    qq: 'https://qm.qq.com/q/bg0fiK1Yl2',
    docs: 'https://eaststar-document.pages.dev/'
  },
  slides: [
    { id: 'compatibility', media: null },
    { id: 'dedicated', media: null },
    { id: 'ecosystem', media: null },
    { id: 'pilot', media: null }
  ]
};

// media: { type: 'image', src: './assets/…' }
// media: { type: 'video', src: './assets/…', poster: './assets/…' }
const messages = {
  'zh-CN': {
    home: '主页',
    host: '我要开服',
    download: '下载{short}',
    servers: '服务器状态',
    docs: '文档',
    description: '泰坦陨落 2 社区客户端与专用服务器',
    pause: '暂停轮播',
    play: '播放轮播',
    slides: {
      compatibility: { lines: ['同时兼容官服', '和一萨特'], text: '从同一个主菜单进入官方多人游戏、边境防御和社区服务器。' },
      dedicated: { lines: ['更强大的', '服务端'], text: '在公网设备或自己的高性能 PC 上运行专用服务器。' },
      ecosystem: { lines: ['北极星原生', '生态支持'], text: '基于 Northstar，延续社区的模组与专用服生态。' },
      pilot: { lines: ['成为瞩目的', '铁驭'], text: '在社区服务器里集结战友，开启下一场对局。' }
    },
    hostLead: '在 {short}，你可以用云服务器或自己的高性能 PC 开服。准备好可访问的公网入口，即可提交申请。',
    preparation: '准备公网连接',
    preparationText: '自行准备 FRP 或有公网入口的设备。游戏 UDP 端口可从公网访问后，无需额外设置网络，即可在本页申请和管理服务器。',
    publicDevice: '公网设备',
    publicDeviceText: '使用云服务器或已有公网地址的设备。',
    frp: '本地 PC + FRP',
    frpText: '为游戏 UDP 端口建立 FRP 转发。',
    application: '申请开服',
    loginRequired: '使用 GitHub 登录后提交开服申请。',
    login: '使用 GitHub 登录',
    oauthProfileStatus: '暂时无法读取 GitHub 账号。账号接口状态 {profile}，令牌校验状态 {token}。',
    logout: '退出登录',
    account: '已登录为 @{login}',
    type: '服务器类型',
    casual: '娱乐服',
    formal: '正式服',
    casualText: '对局数据上传关闭。',
    formalText: '审核通过后可以上传对局数据。',
    legacy: '认证服',
    address: 'IP 或域名',
    port: 'UDP 端口',
    name: '服务器名称',
    intro: '简介（选填）',
    qq: 'QQ 交流群（选填）',
    publishFields: '审核通过后，服务器信息会显示在服务器状态页。',
    submit: '提交开服申请',
    save: '保存修改',
    cancel: '取消编辑',
    busy: '处理中…',
    submitted: '申请已提交，等待维护者审核。',
    saved: '服务器信息已更新。',
    mine: '我的服务器',
    noApplications: '你的申请和认证服务器会显示在这里。',
    review: '审核申请',
    noReviews: '暂无待审核申请。',
    approve: '通过',
    reject: '驳回',
    reviewed: '审核结果已更新。',
    edit: '编辑',
    withdraw: '撤回申请',
    withdrawn: '申请已撤回。',
    showKey: '查看开服码',
    hideKey: '隐藏开服码',
    copyKey: '复制',
    copied: '已复制开服码。',
    pending: '待审核',
    approved: '已认证',
    rejected: '已驳回',
    withdrawnState: '已撤回',
    serverLead: '查看所有通过认证的社区服务器和最近的运行登记。',
    certifiedCount: '认证服务器 · {count}',
    refresh: '刷新列表',
    loading: '正在加载…',
    noServers: '暂无认证服务器。',
    registered: '运行已登记',
    stopped: '已停止',
    unregistered: '暂无运行登记',
    matchDataOn: '对局数据上传开启',
    matchDataOff: '对局数据上传关闭',
    lastRegistration: '最近登记 {date}',
    qqLabel: 'QQ 群 {value}',
    mapLabel: '地图 {value}',
    applicants: '申请人 @{login}',
    downloadTitle: '下载 {brand} 客户端',
    downloadDescription: '选择下载渠道。',
    github: 'GitHub',
    githubDownload: '下载官方发布包',
    qqGroup: 'QQ 交流群',
    qqDownload: '进群下载客户端',
    close: '关闭',
    errors: {
      unavailable: '服务暂时不可用，请稍后刷新。',
      oauth_unavailable: 'GitHub 登录尚未配置。',
      oauth_cancelled: 'GitHub 登录已取消。',
      oauth_failed: 'GitHub 登录未完成，请重试。',
      oauth_state: '登录请求已失效。请在同一浏览器里从官网重新发起登录。',
      oauth_credentials: 'GitHub OAuth 凭据校验失败，请联系站点管理员。',
      oauth_redirect: 'GitHub OAuth 回调地址校验失败，请联系站点管理员。',
      oauth_code: 'GitHub 授权码无效或已过期，请重新登录。',
      oauth_email: '请先在 GitHub 验证你的主邮箱，再重新登录。',
      oauth_exchange: 'GitHub 授权码交换失败。请稍后重试。',
      oauth_profile: '暂时无法读取 GitHub 账号。请稍后重试。',
      oauth_session: '官网暂时无法建立登录会话。请稍后重试。',
      signed_out: '登录已过期，请重新登录。',
      forbidden: '当前账号没有执行此操作的权限。',
      conflict: '记录已修改，或该地址和端口已有申请。请刷新后重试。',
      missing: '服务器申请已变更，请刷新后重试。',
      type: '请选择服务器类型。',
      host: '请输入域名或公网 IPv4 地址。',
      port: '请输入 1–65535 之间的整数端口。',
      name: '请输入 2–48 个字符的服务器名称。',
      description: '简介最多 300 个字符。',
      qq: '请输入 QQ 群号或有效的 QQ 群邀请链接。'
    }
  }
};

export const copy = messages[site.locale];

export function text(key, values = {}) {
  const template = key.split('.').reduce((value, part) => value?.[part], copy) ?? key;
  const variables = { brand: site.brand.name, short: site.brand.short, ...values };
  return template.replace(/\{(\w+)\}/g, (placeholder, name) => variables[name] ?? placeholder);
}
