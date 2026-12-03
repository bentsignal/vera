import ExpoModulesCore
import Foundation

struct UploadOptions: Record {
  /// Names this upload in its `onUploadProgress` events.
  @Field var id: String = ""
  @Field var url: String = ""
  @Field var uri: String = ""
  @Field var method: String = "PUT"
  @Field var headers: [String: String] = [:]
}

/// Sends a file from disk as a request's body, reporting how much has gone
/// as it goes (expo-file-system's upload reports nothing on iOS, so a send's
/// progress sat still until the whole file was up). It reads the task's
/// bytes sent a few times a second rather than waiting on a delegate
/// callback, which iOS doesn't make for these tasks. A minute without
/// progress fails it, so a dead connection offers Try Again.
final class FileUploads {
  var onProgress: ((String, Int64) -> Void)?
  private let session: URLSession = {
    let configuration = URLSessionConfiguration.default
    configuration.timeoutIntervalForRequest = 60
    configuration.waitsForConnectivity = false
    return URLSession(configuration: configuration)
  }()

  func upload(_ options: UploadOptions, done: @escaping (Result<(Int, String), Error>) -> Void) {
    guard let url = URL(string: options.url) else {
      done(.failure(MediaToolsError.failed("url")))
      return
    }
    var request = URLRequest(url: url)
    request.httpMethod = options.method
    for (name, value) in options.headers { request.setValue(value, forHTTPHeaderField: name) }
    let timer = DispatchSource.makeTimerSource(queue: .global(qos: .utility))
    let task = session.uploadTask(with: request, fromFile: fileURL(options.uri)) { data, response, error in
      timer.cancel()
      if let error {
        done(.failure(error))
        return
      }
      let status = (response as? HTTPURLResponse)?.statusCode ?? 0
      done(.success((status, data.flatMap { String(data: $0, encoding: .utf8) } ?? "")))
    }
    var last: Int64 = -1
    timer.schedule(deadline: .now() + 0.1, repeating: 0.1)
    timer.setEventHandler { [weak self, weak task] in
      guard let task else { return }
      let sent = task.countOfBytesSent
      if sent != last {
        last = sent
        self?.onProgress?(options.id, sent)
      }
    }
    timer.resume()
    task.resume()
  }
}
