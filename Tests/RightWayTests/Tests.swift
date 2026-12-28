import Testing
@testable import RightWay

struct FixedDistribution: DistributionReading {
    struct Failure: Error {
        init() {}
    }

    private let result: Result<DistributionAnswer, Failure>

    init(_ answer: DistributionAnswer) {
        result = .success(answer)
    }

    init(throwing failure: Failure) {
        result = .failure(failure)
    }

    func answer() async throws -> DistributionAnswer {
        try result.get()
    }
}

@Test(arguments: DistributionAnswer.allCases)
func opensForSandboxOnly(answer: DistributionAnswer) async {
    let gate = DiagnosticsGate(
        distribution: FixedDistribution(answer))

    let isOpen = await gate.isOpen()

    #expect(isOpen == (answer == .sandbox))
}
