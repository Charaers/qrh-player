/* 由 tools/build-samples.js 自动生成，请勿直接修改；改题库请编辑 示例题库/*.json 后重新生成。 */
window.DEMO_BANKS = [
  {
    "id": "bk_10l13xf",
    "meta": {
      "title": "计算机网络基础",
      "subject": "计算机网络",
      "description": "覆盖 OSI 模型、数据链路层、网络层、传输层与常用应用层协议，共 27 题，适合入门复习与自测。",
      "version": "1.0",
      "author": "示例题库"
    },
    "questions": [
      {
        "id": "q_s4d6ux",
        "type": "single",
        "stem": "在 OSI 参考模型中，负责提供端到端可靠传输服务的是哪一层？",
        "options": [
          "网络层",
          "传输层",
          "会话层",
          "数据链路层"
        ],
        "answer": [
          "B"
        ],
        "keywords": [],
        "explanation": "传输层（如 TCP）为应用进程提供端到端的可靠数据传输；网络层负责主机到主机的路由与转发。",
        "chapter": "概述",
        "tags": [
          "OSI",
          "传输层"
        ],
        "difficulty": 1,
        "score": 1,
        "important": true,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_1vbch3i",
        "type": "single",
        "stem": "TCP/IP 体系结构中不包含下列哪一层？",
        "options": [
          "应用层",
          "传输层",
          "表示层",
          "网络接口层"
        ],
        "answer": [
          "C"
        ],
        "keywords": [],
        "explanation": "TCP/IP 四层模型为：应用层、传输层、网际层（网络层）、网络接口层。表示层是 OSI 七层模型中的概念。",
        "chapter": "概述",
        "tags": [
          "TCP/IP",
          "体系结构"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_dl5n9",
        "type": "judge",
        "stem": "在 OSI 参考模型中，数据链路层负责比特流在物理介质上的透明传输。",
        "options": [
          "正确",
          "错误"
        ],
        "answer": [
          "B"
        ],
        "keywords": [],
        "explanation": "比特流的透明传输由物理层完成；数据链路层的职责是把网络层数据封装成帧，并进行差错检测、介质访问控制等。",
        "chapter": "概述",
        "tags": [
          "OSI",
          "数据链路层"
        ],
        "difficulty": 2,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_1k0zpen",
        "type": "multiple",
        "stem": "下列属于分组交换特点的有？",
        "options": [
          "存储转发",
          "线路独占",
          "统计复用",
          "可能产生排队时延"
        ],
        "answer": [
          "A",
          "C",
          "D"
        ],
        "keywords": [],
        "explanation": "分组交换采用存储转发与统计复用，多个用户共享链路，因此可能产生排队时延和抖动；线路独占是电路交换的特点。",
        "chapter": "概述",
        "tags": [
          "交换方式",
          "分组交换"
        ],
        "difficulty": 2,
        "score": 1,
        "important": true,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_1fnabl0",
        "type": "fill",
        "stem": "衡量信道传输速率的基本单位是 ____（填英文符号即可）。",
        "options": null,
        "answer": [
          "bit/s",
          "bps",
          "b/s",
          "比特/秒"
        ],
        "keywords": [],
        "explanation": "传输速率指单位时间内传输的比特数，常用单位为 bit/s，也就是 bps。",
        "chapter": "概述",
        "tags": [
          "性能指标",
          "速率"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_1u7c9ce",
        "type": "short",
        "stem": "简述电路交换与分组交换的主要区别。",
        "options": null,
        "answer": [
          "电路交换需要先建立一条端到端的专用通路，通信期间独占线路资源，时延小但线路利用率低；分组交换把数据切分成小分组，采用存储转发和统计复用，线路利用率高，但可能产生排队时延、抖动与乱序。"
        ],
        "keywords": [
          "建立连接",
          "独占",
          "存储转发",
          "统计复用",
          "时延",
          "利用率"
        ],
        "explanation": "可以从是否需要建立连接、资源占用方式、时延与利用率三个角度组织答案。",
        "chapter": "概述",
        "tags": [
          "交换方式"
        ],
        "difficulty": 3,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_1y65ylr",
        "type": "single",
        "stem": "以太网 MAC 地址的长度是多少位？",
        "options": [
          "32 位",
          "48 位",
          "64 位",
          "128 位"
        ],
        "answer": [
          "B"
        ],
        "keywords": [],
        "explanation": "MAC 地址为 48 位（6 字节），通常写成 12 个十六进制数字，例如 00-1A-2B-3C-4D-5E。",
        "chapter": "数据链路层",
        "tags": [
          "以太网",
          "MAC"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_1tmpgpq",
        "type": "single",
        "stem": "下列协议中，用于把 IP 地址解析为 MAC 地址的是？",
        "options": [
          "ARP",
          "ICMP",
          "DHCP",
          "DNS"
        ],
        "answer": [
          "A"
        ],
        "keywords": [],
        "explanation": "ARP（地址解析协议）根据 IP 地址查询对应的 MAC 地址；ICMP 用于差错与控制报文，DHCP 分配 IP 配置，DNS 解析域名。",
        "chapter": "数据链路层",
        "tags": [
          "ARP"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_kxf500",
        "type": "multiple",
        "stem": "关于以太网交换机的自学习机制，下列说法正确的有？",
        "options": [
          "记录收到帧的源 MAC 与入端口",
          "根据目的 MAC 查找转发表进行转发",
          "对未知单播帧进行泛洪",
          "转发时修改帧的目的 MAC 地址"
        ],
        "answer": [
          "A",
          "B",
          "C"
        ],
        "keywords": [],
        "explanation": "交换机根据源 MAC 学习端口映射，按目的 MAC 查表转发；查不到表项时泛洪。交换机在转发时不会修改目的 MAC 地址。",
        "chapter": "数据链路层",
        "tags": [
          "交换机",
          "自学习"
        ],
        "difficulty": 2,
        "score": 1,
        "important": true,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_te42yn",
        "type": "judge",
        "stem": "CSMA/CD 协议主要用于无线局域网。",
        "options": [
          "正确",
          "错误"
        ],
        "answer": [
          "B"
        ],
        "keywords": [],
        "explanation": "CSMA/CD 用于早期共享式有线以太网；无线局域网使用 CSMA/CA 来避免冲突。",
        "chapter": "数据链路层",
        "tags": [
          "CSMA/CD",
          "以太网"
        ],
        "difficulty": 2,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_au0jvw",
        "type": "fill",
        "stem": "以太网规定的最小帧长为 ____ 字节（不含前导码）。",
        "options": null,
        "answer": [
          "64",
          "64字节",
          "64 字节"
        ],
        "keywords": [],
        "explanation": "以太网最小帧长为 64 字节，小于该长度的帧会被当作冲突碎片而丢弃。",
        "chapter": "数据链路层",
        "tags": [
          "以太网",
          "帧"
        ],
        "difficulty": 2,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_xkn02y",
        "type": "single",
        "stem": "VLAN 的主要作用是？",
        "options": [
          "提高链路带宽",
          "隔离广播域",
          "对数据进行加密",
          "延长传输距离"
        ],
        "answer": [
          "B"
        ],
        "keywords": [],
        "explanation": "VLAN 在二层逻辑上划分网络，可以缩小广播域，提升安全性和管理灵活性。",
        "chapter": "数据链路层",
        "tags": [
          "VLAN"
        ],
        "difficulty": 2,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_yroqzp",
        "type": "single",
        "stem": "IPv4 地址的长度是多少位？",
        "options": [
          "32 位",
          "48 位",
          "64 位",
          "128 位"
        ],
        "answer": [
          "A"
        ],
        "keywords": [],
        "explanation": "IPv4 地址为 32 位，通常写成点分十进制；IPv6 地址为 128 位。",
        "chapter": "网络层",
        "tags": [
          "IPv4"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_chqrbb",
        "type": "single",
        "stem": "下列哪个地址属于私有 IP 地址？",
        "options": [
          "8.8.8.8",
          "172.16.5.4",
          "192.169.1.1",
          "203.0.113.9"
        ],
        "answer": [
          "B"
        ],
        "keywords": [],
        "explanation": "RFC 1918 规定的私有地址段为 10.0.0.0/8、172.16.0.0/12 和 192.168.0.0/16。172.16.5.4 属于 172.16.0.0/12。",
        "chapter": "网络层",
        "tags": [
          "IP 地址",
          "私有地址"
        ],
        "difficulty": 2,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_1x015me",
        "type": "multiple",
        "stem": "下列属于网络层功能的有？",
        "options": [
          "路由选择",
          "IP 分片与重组",
          "差错报告（ICMP）",
          "端到端可靠传输"
        ],
        "answer": [
          "A",
          "B",
          "C"
        ],
        "keywords": [],
        "explanation": "网络层负责路由选择、IP 分片与重组、ICMP 差错报告等；端到端可靠传输由传输层（TCP）负责。",
        "chapter": "网络层",
        "tags": [
          "网络层",
          "ICMP"
        ],
        "difficulty": 2,
        "score": 1,
        "important": true,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_zu29ci",
        "type": "judge",
        "stem": "NAT 技术可以在一定程度上缓解 IPv4 地址短缺的问题。",
        "options": [
          "正确",
          "错误"
        ],
        "answer": [
          "A"
        ],
        "keywords": [],
        "explanation": "NAT 让多台内网主机共用少量公网地址访问外网，从而缓解 IPv4 地址不足。",
        "chapter": "网络层",
        "tags": [
          "NAT",
          "IPv4"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_1h477rx",
        "type": "fill",
        "stem": "子网掩码 255.255.255.0 对应的前缀长度是 ____ 位。",
        "options": null,
        "answer": [
          "24",
          "/24",
          "24 位",
          "24位"
        ],
        "keywords": [],
        "explanation": "255.255.255.0 的二进制中有 24 个连续的 1，因此前缀长度为 /24。",
        "chapter": "网络层",
        "tags": [
          "子网掩码",
          "CIDR"
        ],
        "difficulty": 2,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_nvitf2",
        "type": "single",
        "stem": "RIP 路由协议使用的路由算法是？",
        "options": [
          "链路状态算法",
          "距离向量算法",
          "路径向量算法",
          "最短路径优先算法"
        ],
        "answer": [
          "B"
        ],
        "keywords": [],
        "explanation": "RIP 基于距离向量（Bellman-Ford）算法，以跳数作为度量，最大跳数为 15。",
        "chapter": "网络层",
        "tags": [
          "RIP",
          "路由算法"
        ],
        "difficulty": 2,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_do9nhh",
        "type": "short",
        "stem": "简述 ARP 的工作过程。",
        "options": null,
        "answer": [
          "主机先查询本机 ARP 缓存；若没有目标 IP 对应的表项，则在本网段广播 ARP 请求；目标主机收到后以单播方式回复自己的 MAC 地址；双方更新 ARP 缓存后即可通信。"
        ],
        "keywords": [
          "ARP 缓存",
          "广播",
          "单播",
          "MAC 地址"
        ],
        "explanation": "答题要点：查缓存 → 广播请求 → 单播应答 → 更新缓存。",
        "chapter": "网络层",
        "tags": [
          "ARP"
        ],
        "difficulty": 3,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_1ozmng5",
        "type": "single",
        "stem": "TCP 三次握手中，第二个报文段的标志位是？",
        "options": [
          "SYN=1，ACK=0",
          "SYN=1，ACK=1",
          "SYN=0，ACK=1",
          "FIN=1，ACK=0"
        ],
        "answer": [
          "B"
        ],
        "keywords": [],
        "explanation": "第二次握手由服务器发送 SYN=1、ACK=1 的报文段，既确认客户端的 SYN，又同步自己的序号。",
        "chapter": "传输层",
        "tags": [
          "TCP",
          "三次握手"
        ],
        "difficulty": 2,
        "score": 1,
        "important": true,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_19wmt2d",
        "type": "multiple",
        "stem": "TCP 提供的特性包括？",
        "options": [
          "面向连接",
          "可靠传输",
          "流量控制",
          "无连接"
        ],
        "answer": [
          "A",
          "B",
          "C"
        ],
        "keywords": [],
        "explanation": "TCP 面向连接，提供可靠传输、流量控制和拥塞控制；无连接是 UDP 的特点。",
        "chapter": "传输层",
        "tags": [
          "TCP"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_wcjn4m",
        "type": "judge",
        "stem": "UDP 是一种提供可靠传输的协议。",
        "options": [
          "正确",
          "错误"
        ],
        "answer": [
          "B"
        ],
        "keywords": [],
        "explanation": "UDP 无连接、不保证可靠交付，只做尽最大努力交付；可靠性需要由应用层或上层协议保证。",
        "chapter": "传输层",
        "tags": [
          "UDP"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_1i9xayx",
        "type": "fill",
        "stem": "TCP 首部中，用于告诉对方自己还能接收多少数据的字段是 ____ 字段。",
        "options": null,
        "answer": [
          "窗口",
          "接收窗口",
          "rwnd",
          "window"
        ],
        "keywords": [],
        "explanation": "TCP 首部的窗口字段（接收窗口 rwnd）用于告知对方自己还能接收多少字节，从而实现流量控制。",
        "chapter": "传输层",
        "tags": [
          "TCP",
          "流量控制"
        ],
        "difficulty": 3,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_zfiv4a",
        "type": "single",
        "stem": "HTTPS 默认使用的端口号是？",
        "options": [
          "21",
          "53",
          "80",
          "443"
        ],
        "answer": [
          "D"
        ],
        "keywords": [],
        "explanation": "HTTPS 默认端口为 443，HTTP 为 80，FTP 为 21，DNS 为 53。",
        "chapter": "应用层",
        "tags": [
          "HTTPS",
          "端口"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_dezzuy",
        "type": "short",
        "stem": "简述 TCP 四次挥手的过程，并说明 TIME_WAIT 状态的作用。",
        "options": null,
        "answer": [
          "四次挥手：主动关闭方发送 FIN；对方回复 ACK；对方发送自己的 FIN；主动关闭方回复 ACK。TIME_WAIT 出现在主动关闭方，持续 2MSL，用于确保最后一个 ACK 能到达对方，并让旧连接的重复报文段在网络中消失。"
        ],
        "keywords": [
          "FIN",
          "ACK",
          "2MSL",
          "重复报文"
        ],
        "explanation": "注意区分主动关闭方与被动关闭方；TIME_WAIT 的本质是保证连接可靠终止，并防止旧报文干扰新连接。",
        "chapter": "传输层",
        "tags": [
          "TCP",
          "四次挥手"
        ],
        "difficulty": 4,
        "score": 1,
        "important": true,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_q3lfc6",
        "type": "single",
        "stem": "DNS 的主要作用是？",
        "options": [
          "把域名解析为 IP 地址",
          "为内网主机分配 IP 地址",
          "加密网页传输内容",
          "在链路层转发数据帧"
        ],
        "answer": [
          "A"
        ],
        "keywords": [],
        "explanation": "DNS 是域名系统，负责域名与 IP 地址之间的解析；分配 IP 地址由 DHCP 完成。",
        "chapter": "应用层",
        "tags": [
          "DNS"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_12mox6z",
        "type": "judge",
        "stem": "HTTP 是一种无状态协议。",
        "options": [
          "正确",
          "错误"
        ],
        "answer": [
          "A"
        ],
        "keywords": [],
        "explanation": "HTTP 本身不保存请求之间的状态，常借助 Cookie、Session 等机制来维持会话。",
        "chapter": "应用层",
        "tags": [
          "HTTP"
        ],
        "difficulty": 2,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      }
    ],
    "source": "计算机网络基础.json"
  },
  {
    "id": "bk_1qgd3rt",
    "meta": {
      "title": "生活常识·判断题",
      "subject": "通识",
      "description": "12 道判断正误的小题，用来演示纯判断题题库和多题库切换。",
      "version": "1.0",
      "author": "示例题库"
    },
    "questions": [
      {
        "id": "q_7qa7vc",
        "type": "judge",
        "stem": "人体最大的器官是皮肤。",
        "options": [
          "正确",
          "错误"
        ],
        "answer": [
          "A"
        ],
        "keywords": [],
        "explanation": "皮肤覆盖全身，是面积最大、重量约占体重 16% 的器官。",
        "chapter": "生物",
        "tags": [
          "人体"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_mki9h7",
        "type": "judge",
        "stem": "光在真空中的传播速度约为每秒 30 万公里。",
        "options": [
          "正确",
          "错误"
        ],
        "answer": [
          "A"
        ],
        "keywords": [],
        "explanation": "真空光速约为 299792458 米/秒，常近似为每秒 30 万公里。",
        "chapter": "物理",
        "tags": [
          "光速"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_jspr9n",
        "type": "judge",
        "stem": "在标准大气压下，水的沸点是 90 摄氏度。",
        "options": [
          "正确",
          "错误"
        ],
        "answer": [
          "B"
        ],
        "keywords": [],
        "explanation": "在标准大气压（约 101.3 kPa）下，水的沸点是 100 摄氏度。",
        "chapter": "物理",
        "tags": [
          "沸点"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_18cdafe",
        "type": "judge",
        "stem": "蝙蝠属于鸟类。",
        "options": [
          "正确",
          "错误"
        ],
        "answer": [
          "B"
        ],
        "keywords": [],
        "explanation": "蝙蝠是哺乳动物：体表有毛、胎生哺乳，只是演化出了飞行能力。",
        "chapter": "生物",
        "tags": [
          "动物分类"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_axqqsj",
        "type": "judge",
        "stem": "声音可以在真空中传播。",
        "options": [
          "正确",
          "错误"
        ],
        "answer": [
          "B"
        ],
        "keywords": [],
        "explanation": "声音是机械波，需要介质才能传播，真空中没有介质，因此不能传播声音。",
        "chapter": "物理",
        "tags": [
          "声波"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_1vxbh5s",
        "type": "judge",
        "stem": "北半球一年中白昼最长的一天是夏至。",
        "options": [
          "正确",
          "错误"
        ],
        "answer": [
          "A"
        ],
        "keywords": [],
        "explanation": "夏至时太阳直射北回归线，北半球白昼最长、黑夜最短。",
        "chapter": "地理",
        "tags": [
          "节气"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_1f3m0l1",
        "type": "judge",
        "stem": "血液中运输氧气的主要成分是红细胞。",
        "options": [
          "正确",
          "错误"
        ],
        "answer": [
          "A"
        ],
        "keywords": [],
        "explanation": "红细胞中的血红蛋白负责结合并运输氧气，白细胞主要参与免疫防御。",
        "chapter": "生物",
        "tags": [
          "血液"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_1q1luox",
        "type": "judge",
        "stem": "彩虹的形成与光的折射和反射有关。",
        "options": [
          "正确",
          "错误"
        ],
        "answer": [
          "A"
        ],
        "keywords": [],
        "explanation": "阳光进入水滴后发生折射、反射和色散，不同颜色的光偏折角度不同，于是形成彩虹。",
        "chapter": "物理",
        "tags": [
          "光学"
        ],
        "difficulty": 2,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_1llt2h9",
        "type": "judge",
        "stem": "地球是太阳系中距离太阳最近的行星。",
        "options": [
          "正确",
          "错误"
        ],
        "answer": [
          "B"
        ],
        "keywords": [],
        "explanation": "距离太阳最近的行星是水星，地球是第三近的行星。",
        "chapter": "天文",
        "tags": [
          "太阳系"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_1lugrrg",
        "type": "judge",
        "stem": "维生素 D 可以通过适度晒太阳在人体内合成。",
        "options": [
          "正确",
          "错误"
        ],
        "answer": [
          "A"
        ],
        "keywords": [],
        "explanation": "皮肤中的 7-脱氢胆固醇经紫外线照射可转化为维生素 D3，适度日晒有助于合成维生素 D。",
        "chapter": "生物",
        "tags": [
          "营养"
        ],
        "difficulty": 2,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_1pbkqe5",
        "type": "judge",
        "stem": "铁在潮湿的空气中比在干燥的空气中更容易生锈。",
        "options": [
          "正确",
          "错误"
        ],
        "answer": [
          "A"
        ],
        "keywords": [],
        "explanation": "铁生锈需要同时接触氧气和水，潮湿环境同时满足这两个条件，腐蚀更快。",
        "chapter": "化学",
        "tags": [
          "金属腐蚀"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      },
      {
        "id": "q_161nso9",
        "type": "judge",
        "stem": "月球本身会发光。",
        "options": [
          "正确",
          "错误"
        ],
        "answer": [
          "B"
        ],
        "keywords": [],
        "explanation": "月球不发光，我们看到的月光是它反射的太阳光。",
        "chapter": "天文",
        "tags": [
          "月球"
        ],
        "difficulty": 1,
        "score": 1,
        "important": false,
        "image": "",
        "imageAlt": ""
      }
    ],
    "source": "生活常识判断.json"
  }
];
