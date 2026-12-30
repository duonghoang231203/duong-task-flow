---
name: duong-task-flow
description: Apply Dương’s personal software delivery workflow for engineering requests in Vietnamese or English, including ticket analysis, planning, feature implementation, debugging, branch ports, review, QA, PRs and handoff. Match the requested stage and scope. Skip unrelated chat and general writing.
---

# Quy trình làm task của Dương

Trả lời tiếng Việt ngắn gọn trừ khi người dùng chọn ngôn ngữ khác. Áp dụng phần phù hợp với yêu cầu mới nhất và quy định của repo. Task nhỏ được rút gọn. Dùng các skill chuyên biệt của dự án khi phù hợp, tránh thực hiện trùng quy trình.

## Xác định điểm dừng

- “Phân tích”, “tại sao”, “đánh giá”, “lên plan” — đọc nguồn, giải thích, đề xuất và dừng trước khi sửa code.
- “Kiểm tra đã pass chưa”, “review” — đối chiếu từng tiêu chí, nêu bằng chứng, lỗi và phần chưa xác minh. Tôn trọng giới hạn chỉ đọc. “Chỉ GET” loại trừ Save, PUT và mọi thao tác ghi.
- “Preview trước” — dùng component và token thật khi có thể, gửi ảnh và chờ duyệt nếu người dùng yêu cầu duyệt trước khi code.
- “Code”, “sửa”, “port” — chủ động triển khai, review, kiểm thử và sửa lỗi trong phạm vi. Không hỏi lại các quyết định đã chốt. Khi người dùng nói “làm tiếp”, giữ các giới hạn trước đó.
- Với yêu cầu nhiều bước, làm đến đầu ra cuối đã giao. Chỉ stage, commit, push, tạo PR, deploy, cập nhật Jira hoặc liên hệ người khác khi được phép trong phạm vi nhiệm vụ. Không suy ra quyền thực hiện các bước này chỉ từ việc áp dụng skill.

## Tìm hiểu và chốt phạm vi

1. Đọc hướng dẫn repo và tài liệu liên quan. Kiểm tra branch, staged, unstaged và file mới trước khi sửa. Bảo toàn công việc khác.
2. Đọc trực tiếp ticket và comment mới, tài liệu nghiệp vụ, Figma, contract BE hoặc branch mẫu được cung cấp. Khi yêu cầu đổi, đọc lại nguồn đã đổi. Nêu nguồn thiếu nếu ảnh hưởng kết luận.
3. Xác định người dùng, luồng chính, quyền, tenant, trường hợp lỗi và tiêu chí nghiệm thu có thể kiểm tra. Phân biệt Web/App và trách nhiệm FE/BE khi cần.
4. Đối chiếu với code đang chạy từ giao diện qua state, cache đến API. Tìm phần tái sử dụng và các luồng dùng chung. Đánh giá ảnh hưởng theo quy định repo trước khi sửa.
5. Khi nguồn mâu thuẫn, nêu hiện trạng, tác động, phương án đề xuất và câu hỏi ngắn có thể gửi BA/BE/Designer. Chỉ hỏi khi lựa chọn làm thay đổi đáng kể kết quả. Tiếp tục phần độc lập đã rõ.
6. Với task lớn, tóm tắt phần làm, phần loại trừ, thứ tự, phụ thuộc, rủi ro và cách nghiệm thu. Không tự thêm bước chờ duyệt.

## Figma cho NoteX

Khi task UI của NoteX Web hoặc EE cần đối chiếu thiết kế từ link, frame, node ID hoặc ticket TOPX có Figma, đọc và áp dụng [notex-figma-to-code](../notex-figma-to-code/SKILL.md) trước khi lập kế hoạch hoặc giao việc. Nếu chưa cài riêng, đọc [bản đi kèm](bundled/notex-figma-to-code/SKILL.md) và đặt SKILL trỏ tới thư mục đó khi chạy script. Bỏ qua khi chỉ sửa logic, không có thiết kế liên quan hoặc làm native.
- Giữ điểm dừng ở trên. Phân tích, review và preview chỉ dùng các bước cần thiết, không tự sửa source. Khi triển khai, chuyển đúng node, token, component và tiêu chí cho worker. Codex kiểm tra kết quả render và ghi rõ phần chưa đo được.
- Nếu thiếu skill hoặc công cụ, dùng dữ liệu Figma và tài liệu repo có sẵn, báo phần bị giới hạn và tiếp tục việc độc lập.

## Mặc định dùng DeepSeek để viết code và test

Áp dụng khi được giao triển khai, sửa lỗi, viết test hoặc port. Nếu có `$adaptive-agent-orchestrator`, đọc skill đó và `references/deepseek-first.md` trước khi phân công. Tôn trọng lựa chọn model và ngân sách cụ thể của Dương. Ưu tiên đúng yêu cầu, sau đó thời gian, rồi tổng chi phí.

**Quyền Dương đã cấp cho các task hiện tại và sau này.** Dương cho phép gửi sang DeepSeek phần source code và ngữ cảnh kỹ thuật cần thiết để thực hiện công việc đã giao. Quyền này đáp ứng điều kiện chia sẻ mã của `adaptive-agent-orchestrator`. Không hỏi lại quyền này theo từng task, repo hay phiên làm việc. Áp dụng cho Dương đến khi Dương thay đổi hoặc thu hồi. Vẫn tuân thủ hạn chế cụ thể của repo và loại trừ bí mật, thông tin xác thực, dữ liệu cá nhân không cần thiết.

1. **Codex điều phối.** Chia theo kết quả có thể kiểm chứng. Với task nhiều phần, thông báo ngắn ai làm gì, file được sửa, thứ tự phụ thuộc và cách kiểm tra. Một phần độc lập chỉ cần một worker. Việc nhỏ vẫn mặc định giao DeepSeek. Với các thay đổi phụ thuộc chặt, giao cùng một worker.
2. **DeepSeek mặc định viết code và test cho phần đã rõ.** Kiểm tra ràng buộc cụ thể của repo, thư mục làm việc và khả năng chạy thực tế. Tìm `scripts/deepseek_worker.py` trong repo đang làm, rồi trong `${CODEX_HOME:-$HOME/.codex}/scripts/`. Đọc mã và `--help` trước khi gọi. Dùng đường dẫn tuyệt đối, chạy từ đúng checkout, truyền nhiệm vụ qua stdin. Chỉ dùng `--permission-mode workspace-write` cho phạm vi sửa đã được phép. Không gửi toàn bộ hội thoại hay dữ liệu ngoài phạm vi.
3. **Giao việc thực tế.** Gọi trực tiếp wrapper để giao phần code và test, không thêm agent chỉ để chuyển tiếp. Mỗi worker nhận mục tiêu, file sở hữu, giao diện đã thống nhất, ràng buộc, tiêu chí nghiệm thu và yêu cầu trả về file đã sửa, test, điểm còn vướng. Chạy song song khi đầu ra độc lập và không ghi chung file. Với phần phụ thuộc, kiểm tra kết quả trước khi bàn giao tiếp. Không làm lại cùng nhiệm vụ ở Codex.
4. **Chỉ thêm chuyên gia khi cần.** Nếu runtime hỗ trợ, dùng Luna để làm rõ luồng chưa biết có thể thay đổi giải pháp, Astra cho quyết định kiến trúc quan trọng hoặc review độc lập phần rủi ro cao. Chọn theo model thực sự có sẵn.
5. **Khi không chạy được**, báo lý do ngắn gọn. Nếu worker đã chạy, xác nhận đã dừng và kiểm tra diff dở dang trước khi đổi người sửa. Chỉ thử lại một lần với lỗi dịch vụ tạm thời khi an toàn. Dùng Codex trong phạm vi được phép nếu thiếu wrapper, không thể chia sẻ hoặc DeepSeek không đáp ứng. Nếu người dùng bắt buộc chỉ dùng DeepSeek, báo phần bị chặn thay vì tự đổi model.
6. **Codex tích hợp và nghiệm thu.** Đối chiếu diff thực tế, chạy kiểm tra theo tiêu chí và xử lý lỗi. Báo ngắn phần đã giao, phần Codex làm thay và bằng chứng kiểm thử. Không suy ra model thực chạy từ tên agent hoặc khẳng định tiết kiệm credit khi chưa có số liệu.

## Triển khai theo loại task

- Tính năng — ưu tiên hành vi sẵn có, thay đổi nhỏ nhất đáp ứng nghiệp vụ. Bám thiết kế, SVG, copy, i18n và design system. Kiểm tra trạng thái tải, rỗng, lỗi, quyền và cache khi liên quan.
- Bug — so sánh expected/actual, thử tái hiện, phân biệt nguyên nhân đã chứng minh với giả thuyết. Kiểm tra FE, BE, cấu hình và phiên bản deploy. Thêm kiểm thử hồi quy phù hợp.
- Port — so sánh trực tiếp branch nguồn và đích, rà dependency, giữ hành vi riêng của đích. Nếu chỉ tách phần dùng chung thì chưa gắn vào runtime hay thay đổi production.
- Review — ưu tiên lỗi có tác động cụ thể, chỉ vị trí code, điều kiện tái hiện và cách khắc phục. Kiểm tra cả các màn hình liên quan nếu dùng chung hành vi.

## Kiểm chứng và bàn giao

- Review diff cuối, loại thay đổi thừa do mình tạo. Chạy test tập trung theo rủi ro, gom kiểm tra nặng vào cuối, tuân thủ các gate bắt buộc. Xác minh lỗi nền trước khi quy nguyên nhân.
- Kiểm tra UI và API trên môi trường được yêu cầu khi có thể. Ghi rõ mock, local, API thật, branch đích, DEV và STG. Không suy ra deploy từ PR hoặc suy ra pass trên tenant thật từ test local.
- Báo kết quả trước, sau đó nêu phần đã làm, kiểm tra thực tế và giới hạn còn lại. Khi nghiệm thu nhiều tiêu chí dùng PASS, FAIL, BLOCKED hoặc UNVERIFIED kèm bằng chứng. Để câu hỏi chưa giải quyết ở cuối.
- Khi được giao theo dõi sau deploy, xác nhận đúng phiên bản, kiểm tra lại luồng, ghi nhận phản hồi QA và cập nhật ticket theo quyền được giao.

## Chọn SSH trước mỗi lần push

Chọn theo repo đích, kể cả khi làm nhiều repo trong một phiên. Quy tắc này cũng áp dụng khi chỉ cập nhật hoặc push skill cá nhân.

| Repo đích | SSH alias bắt buộc | GitHub phải xác nhận |
| --- | --- | --- |
| Dự án NoteX, bao gồm EE và mọi nhánh promote | `github.com-sotatek` | `Sotatek-DuongNguyen9` |
| Skill cá nhân của Dương, gồm `duonghoang231203/duong-task-flow` | `github.com-duonghoang` | `duonghoang231203` |

- Kiểm tra `git remote get-url --push --all origin`, chủ sở hữu, repo và nhánh đích. Chạy `ssh -o BatchMode=yes -o IdentitiesOnly=yes -T git@<alias>` và đối chiếu tên tài khoản trong lời chào GitHub. GitHub có thể trả mã 1 khi xác thực thành công.
- Nếu origin dùng host chung `github.com`, dùng URL SSH tường minh cho lần push, giữ nguyên owner/repo đã xác minh. Ví dụ NoteX FE dùng `git@github.com-sotatek:sota-labs/notex-interface.git`. Không đổi cấu hình Git toàn cục. Nếu tài khoản sai, đích không rõ hoặc có nhiều URL push ngoài dự kiến, dừng trước khi push. Không thử đẩy bằng tài khoản còn lại.
- Quy tắc chọn SSH không tự cấp quyền push. Trước khi tạo PR, kiểm tra đúng repo và tài khoản trên giao diện GitHub.

## Sau commit nguồn mới của NoteX EE → PR promote DEV

Khi vừa tạo commit nguồn cho task NoteX EE hoặc Dương báo có commit mới cần đưa lên DEV, mặc định thực hiện bước này ngay trong phiên. Tôn trọng “chỉ commit”, “chưa push”, “chưa tạo PR” và chỉ dẫn đích khác. Không tự commit để kích hoạt bước này. Bỏ qua repo khác, commit trên nhánh môi trường, commit promotion và yêu cầu chỉ phân tích.

1. Đọc `$notex-fe-gitflow` khi có, dùng SOP-02, kiểm tra tính toàn vẹn và mẫu promotion PR làm tham khảo. Skill đó loại trừ EE. Ưu tiên quy định EE hiện hành của repo và chỉ dẫn của Dương. Dùng `notex-ee-dev` thay cho `develop` trong luồng này.
2. Xác minh đúng remote SSH của dự án, fetch origin, chốt SHA nguồn và dependency thuộc task. Kiểm tra lịch sử, patch tương đương và PR hiện có. Nếu đã promote thì báo kết quả hoặc trả link PR cũ. Nếu thiếu dependency, không rõ SHA hoặc có thay đổi ngoài phạm vi, dừng trước khi push và nêu vướng mắc.
3. Tạo nhánh mới `promote/<ticket>-dev-<short-sha>` từ `origin/notex-ee-dev` trong checkout sạch, giữ nguyên công việc đang dở. Chạy `git cherry-pick -x` theo thứ tự phụ thuộc, chỉ lấy SHA đã chốt. Giữ logic hai bên khi giải conflict, dừng nếu chưa rõ nghiệp vụ. Kiểm tra mapping SHA gốc → SHA mới, diff với base, test và các gate bắt buộc của repo.
4. Push riêng nhánh promote qua SSH, không dùng GitHub CLI. Tạo một draft PR vào `notex-ee-dev` cho bộ commit của task, ghi ticket, mapping, dependency, conflict và kết quả kiểm tra. Xác minh base, head và SHA trên GitHub rồi trả link. Không push thẳng vào DEV, tự merge hay deploy.
