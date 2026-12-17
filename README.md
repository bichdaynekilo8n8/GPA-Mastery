# GPA Mastery

Ứng dụng lập kế hoạch GPA bằng tiếng Việt, ưu tiên sinh viên UTE-UDN. Dùng React 19, TypeScript strict, Next.js App Router qua Vinext/Vite, Recharts, IndexedDB, PWA và Cloudflare D1. Các phép tính chạy trên máy. Mặc định không cần tài khoản AI.

## GitHub Pages

Địa chỉ dự kiến của repo là [GPA Mastery](https://bichdaynekilo8n8.github.io/GPA-Mastery/). Nhánh `main` chứa mã nguồn, nhánh `gh-pages` chỉ chứa bản đã biên dịch. Chọn **Settings → Pages → Deploy from a branch → gh-pages → /(root) → Save** nếu GitHub chưa chọn nguồn xuất bản.

Bản Pages chạy ngay trong trình duyệt. Nhấn **Hồ sơ → Mở hồ sơ cá nhân** để bắt đầu với bảng điểm trống. Hồ sơ, các kịch bản và lịch nằm trong IndexedDB của trình duyệt đó. Bản này có tư vấn tiếng Việt bằng thuật toán, OCR và hỗ trợ ngoại tuyến sau khi tải xong bộ nhớ PWA. Không có đăng nhập máy chủ, đồng bộ đám mây hoặc gateway AI và QLĐT. Chuyển máy bằng **Xuất → Bản sao lưu toàn bộ hồ sơ → JSON**. Tránh đăng dữ liệu cá nhân hoặc khóa API lên repo. Các dự án Pages cùng tên miền dùng chung nguồn lưu trữ của trình duyệt. Chỉ lưu dữ liệu trên thiết bị riêng và tên miền tin cậy.

Sau khi cài Node và chạy `npm ci`, dùng các lệnh sau từ thư mục gốc.

- `npm run build:pages` tạo thư mục `out` cho đường dẫn `/GPA-Mastery/`. Đặt biến môi trường `PAGES_BASE` nếu đổi tên repo hoặc dùng tên miền riêng.
- `npm run preview:pages` chạy thử tại `http://localhost:4173/GPA-Mastery/`.
- `npx playwright install chromium` rồi `npm run test:pages` để build và chạy E2E desktop, mobile trên cổng 4187. Có thể đặt `CHROMIUM_PATH` để chọn trình duyệt đã cài.
- `npm run deploy:pages` build và cập nhật nhánh `gh-pages` của `origin` bằng Git đã xác thực, không đổi nhánh làm việc, không ép ghi đè. Chạy từ mã nguồn đã lưu vào Git. Muốn chỉ kiểm tra danh sách tệp sau khi build, dùng `node scripts/deploy-pages.mjs --dry-run`.

## Chạy trên máy

Cài Node.js 22.13 trở lên, khuyến nghị Node 24. Giải nén cả thư mục, giữ các tệp ẩn. Trong PowerShell hoặc Terminal tại thư mục chứa package.json, chạy

```sh
npm ci
npm run dev
```

Mở URL localhost được in ra, thường là http://localhost:5173. Lần đầu chạy cần mạng để cài thư viện. predev và prebuild sao chép bộ OCR tiếng Việt cùng PDF worker từ node_modules vào public/reader. Không tải bảng điểm lên dịch vụ OCR.

1. Hồ sơ Minh Anh là **dữ liệu mẫu**, gồm sáu kỳ giả lập. Nhấn ảnh đại diện, chọn **Mở hồ sơ cá nhân**. Lúc chạy trên máy, hồ sơ cá nhân nằm trong IndexedDB của trình duyệt.
2. Trong **Bảng điểm → Quản lý học kỳ**, tạo đủ các kỳ. Mỗi lần học có mã riêng trong kỳ. Học lại dùng cùng mã môn, cùng số tín chỉ, kỳ khác. Nếu trường công nhận môn tương đương, chỉ dùng chung mã sau khi có xác nhận.
3. Chọn **Thêm môn**, nhập trọng số theo đề cương, để trống điểm chưa có. Có thể chuyển sang nhập tổng kết. Mức sàn là điểm tối thiểu được chấp nhận, mặc định 0. Trần điểm và điểm kỳ vọng chỉ dùng trong dự báo. Học phí và số giờ 0 là chưa khai báo.
4. Chọn **Lộ trình tốt nghiệp** để chỉnh chương trình, tín chỉ, chuẩn đầu ra và học bổng. Nhập mã tiên quyết trong phần mở rộng của học phần. Chế độ Dự kiến dùng cho môn chưa học. Các con số khởi tạo cho chương trình, mục tiêu, học bổng, thời lượng và tỉ lệ đầu điểm là gợi ý cá nhân.
5. Bấm Ctrl/Cmd + K để tìm. Ctrl/Cmd + Z để hoàn tác, thêm Shift để làm lại khi không nhập liệu. Có 25 bước trong phiên, nhật ký 60 thao tác trên thiết bị. Dùng **Xuất → Bản sao lưu toàn bộ hồ sơ → JSON** trước khi dọn trình duyệt, đổi máy hoặc xử lý xung đột.
6. Cài PWA trên bản build HTTPS hoặc localhost. Tải trang và các công cụ cần dùng một lần khi có mạng. Hồ sơ đồng bộ cần bật thiết bị riêng tư trong Cài đặt để mở ngoại tuyến. Thiết bị dùng chung cần hồ sơ trình duyệt tách biệt vì IndexedDB không phải kho mã hóa.

## Cách tính và giới hạn

- [QĐ 475 năm 2021 của UTE, Điều 9, 11, 12, 15](https://daotao.ute.udn.vn/QDDT_4752021.pdf) và [Thông tư 08/2021, Điều 9](https://daotao.ute.udn.vn/QCDTDH_20210318.pdf) là mốc tham chiếu cho cấu hình UTE chính quy khóa 2021 trở đi. Xem thêm [cổng trường](https://qldt.ute.udn.vn/quy-che-van-ban/quy-che-dao-tao-tu-khoa-2021-tro-ve-sau). Chưa xác nhận đầy đủ văn bản sửa đổi theo từng khóa và ngành. Kiểm tra với phòng đào tạo trước quyết định học vụ.
- UTE làm tròn tổng kết một số lẻ trước khi đổi theo mốc 8,5 / 7 / 5,5 / 4. A, B, C, D, F lần lượt 4, 3, 2, 1, 0. Tổng điểm hệ 4 nhân tín chỉ chia tổng tín chỉ tính GPA rồi làm tròn hai số lẻ. Hệ 10 hiển thị là trung bình tín chỉ bổ sung. Hồ sơ có dấu cộng chỉ là mẫu cấu hình.
- Tính GPA từng kỳ trên lần học kỳ đó. CPA chọn một kết quả mỗi mã đến hết kỳ chọn, nếu trượt lấy lần sau và cải thiện lấy cao nhất. Miễn R cộng tín chỉ. P cần 5, không tính GPA. Bảo lưu có điểm dùng như một kết quả được công nhận. Ngoài GPA vẫn cộng tín chỉ đã đạt. I và X chờ điểm. Nhập tổng kết trực tiếp khi nhà trường đã công bố kết quả. Môn đủ 2 TC thường yêu cầu ít nhất ba đầu điểm theo QĐ 475.
- Ví dụ 3 TC đạt A, 2 TC đạt B, 1 TC trượt cho (12 + 6 + 0) / 6 = 3,00. Học lại môn cuối lên A thì CPA là 22 / 6 = 3,67. Với trọng số 20/30/50 và hai điểm đầu 9, 8 thì 8,50 cuối kỳ cho tổng thô 8,45 và làm tròn thành 8,5.
- Bộ giải tìm nhị phân trên bước 0,01, kiểm tra lại từng tổ hợp bằng cùng hàm chấm. Dòng cân bằng tối thiểu hóa mức điểm cao nhất còn cần. Các dòng khác là phương án khả thi. Mô phỏng tách bản sao và tính lại theo quy chế hiện hành. Các mức min/max giữ nguyên điểm đã biết.
- Tối ưu dùng quy hoạch động theo tổng điểm tín chỉ. Giữ 3 đường tốt nhất cho mỗi tổng. Trên 60 nhóm hoặc 3.000 tổng trung gian chỉ đưa phương án trần và cảnh báo. Nếu nhiều lần cùng mã đều chưa hoàn tất, ưu tiên lần mới nhất. Bộ tối ưu ưu tiên qua môn, chỉ giữ F khi không thể đạt với trần hiện tại. Với môn cải thiện, mức trung bình cần đạt dùng điểm được công nhận sau thay thế. Phần tốt nghiệp dành tín chỉ cho từng môn đã khai báo một lần và giả định các tín chỉ chưa biết ở trần khi so kịch bản. Tự nhập các môn dự kiến để có đề xuất cụ thể. Lộ trình phân bổ đều tải học, ưu tiên thay F bắt buộc. Mức an toàn và công sức là tiêu chí xếp hạng xác định, không phải xác suất. Kiểm tra tiên quyết theo mã đã qua, không thay thế đăng ký tín chỉ.
- Chỉ dự đoán hạng, không kết luận đủ điều kiện tốt nghiệp hay trúng học bổng. Nhập số TC phải học lại và thông tin kỷ luật để xét hạ hạng theo QĐ 475. Chưa tích hợp lịch học vụ trường. Tiếng Anh hỗ trợ điều hướng và các thẻ chính, các biểu mẫu nghiệp vụ vẫn dùng tiếng Việt.

## Dữ liệu và đồng bộ

- CSV UTF-8 hoặc trang đầu XLSX theo cột Mã môn, Tên môn, Tín chỉ, Điểm, Học kỳ, Năm. Hai cột cuối tùy chọn, năm là năm bắt đầu. Dùng tệp mẫu trong examples. Xem trước và chỉ ghi những hàng hợp lệ khi xác nhận. JSON toàn hồ sơ giữ đủ thông tin. JSON danh sách môn có thể gán vào kỳ đang chọn nếu thiếu định danh kỳ gốc. Báo cáo JSON và kế hoạch JSON dành để phân tích.
- OCR ảnh và PDF scan dùng Tesseract tiếng Việt, PDF văn bản dùng PDF.js. Tối đa 16 MB, 30 trang. Khả năng nhận diện phụ thuộc bố cục. Ưu tiên mỗi dòng theo mẫu IT305 Lập trình Web 3 8.5. Sửa phần văn bản nhận diện rồi kiểm tra trước khi nhập. PDF xuất qua chức năng in của trình duyệt.
- Bản Sites riêng tư dùng danh tính đã xác thực do cổng Sites cấp. Quyền đọc và ghi giới hạn cho chủ sở hữu tại API. D1 không có PostgreSQL RLS. Từng câu truy vấn chỉ định owner, bản ghi dùng khóa ghép. Migration tách 14 bảng và payload JSON cho thuộc tính. Batch nguyên tử có revision và token ghi để chống ghi đè. Chọn phiên bản bằng tay khi xung đột. Giới hạn PUT 850.000 ký tự. Dữ liệu mẫu không đồng bộ. Tệp gốc OCR và lịch sử trò chuyện không được lưu trên máy chủ.
- Không đặt Worker trần trên Internet và tin các header danh tính do máy khách cung cấp. Máy chủ ngoài Sites phải bổ sung cổng xác thực, xóa header giả và cấp định danh từ phiên máy chủ tin cậy. Bản xuất chạy độc lập vô hiệu hóa nhận danh tính Sites khi chưa gắn dự án.
- Không nhập mật khẩu QLĐT. Adapter dùng hai cặp biến máy chủ liệt kê trong .env.example. Đặt secrets trong runtime, không đặt ở client. Khi cấu hình đủ, gateway QLĐT nhận HTTPS POST với subject là ID người dùng của Site, trả courses theo schema Course hoặc danh sách code/name/credits/score. Gateway phải liên kết tài khoản và kiểm tra đồng ý qua API hợp lệ. Không có URL QLĐT được suy đoán.
- Cố vấn mặc định nhận dạng từ khóa tiếng Việt rồi gọi bộ tính. AI tùy chọn nhận HTTPS POST với question, facts, instruction và trả message. Cả hai gateway sử dụng Authorization Bearer bằng token phía máy chủ. Cần bật tùy chọn gửi trong phiên chat. Không dùng diễn giải AI làm số liệu.

## Kiểm tra và triển khai

```sh
npm test
npm run lint
npm run typecheck
npm run build
npm start
```

npm start dùng Wrangler cục bộ. Bản development không đăng ký service worker. Để chạy E2E tự động, mở server ở terminal thứ nhất và trong terminal khác chạy

```sh
npx playwright install chromium
npm run e2e
```

Đặt BASE_URL bằng URL thực nếu khác cổng 5173. Đặt TEST_PWA=1 chỉ khi kiểm tra bản production cục bộ. Không trỏ bộ test vào hồ sơ thật.

Với Sites, dùng dự án mới, giữ định danh được cấp riêng trong .openai/hosting.json và binding d1 tên DB. Chạy build, kiểm tra dist/server/index.js, dist/client, dist/.openai/drizzle rồi triển khai bản riêng tư có xác thực. Hệ thống áp dụng migration theo thứ tự. Không sửa migration đã chạy. Lệnh tạo DB cục bộ cho lần đầu sau build

```sh
npx wrangler d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_academic.sql
```

## Mã nguồn

- app/page.tsx, components và app/globals.css quản lý giao diện. components/store.tsx quản lý hồ sơ, phiên bản, lịch sử.
- lib/model.ts định nghĩa và kiểm tra schema v1. lib/GPAEngine.ts, GradingRules.ts và GradeCalculator.ts là nguồn công thức chung.
- lib/Optimizer.ts, RetakePlanner.ts, Simulator.ts, GraduationPlanner.ts, StudyPlanner.ts và AIAdvisor.ts chứa thuật toán.
- lib/ImportExport.ts, Sync.ts, storage.ts, app/api và drizzle quản lý tệp, đồng bộ và dữ liệu. lib/demo.ts chỉ tạo hồ sơ minh họa và cấu hình ban đầu.
